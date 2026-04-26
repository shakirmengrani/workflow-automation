import { and, asc, between, desc, eq, gt, gte, ilike, inArray, lt, lte, ne, notInArray, or, sql } from "drizzle-orm";
import * as schema from "../db/schema";
import { Db, Transaction } from "../db";

export const TABLES = { ...schema } as any

export type JoinType = "inner" | "left" | "right" | "full";
export type Method = "find" | "insert" | "update" | "delete";
export type Filter =
    | { eq: [string, any] }
    | { ne: [string, any] }
    | { gt: [string, any] }
    | { gte: [string, any] }
    | { lt: [string, any] }
    | { lte: [string, any] }
    | { in: [string, any[]] }
    | { like: [string, string] }
    | { between: [string, any, any] }
    | { and: Filter[] }
    | { or: Filter[] };

export type Search = {
    term: string;
    fields: string[];
};

export type Join = {
    type: JoinType;
    collection: string;
    filter?: Filter;
    search?: Search;
    on: {
        localField: string;
        foreignField: string;
    };
    projection?: { [key: string]: 1 };
    populate?: Join[];
};

export type AggregateDefinition = {
    fn: "sum" | "avg" | "min" | "max" | "count";
    field?: string;
    distinct?: boolean;
};

export type Query = {
    collection?: string;
    method?: Method;
    filter?: Filter;
    search?: Search;
    projection?: { [key: string]: 1 };
    query?: { limit?: number, page?: number, sort?: string };
    populate?: Join[];
    document?: Record<string, any> | Record<string, any>[];
    groupBy?: string[];
    aggregate?: { [alias: string]: AggregateDefinition };
    having?: Filter;
    raw?: string;
    functionCall?: { name: string, args?: any[] };
    procedureCall?: { name: string, args?: any[] };
};

type QueryParams = {
    limit?: number
    page?: number
    sort?: string
    q?: string
}

function query(query: QueryParams, select: any, orderby: string = "created_at:-1", limit = true) {
    const _limit: number = query.limit || 10;
    const _page: number = ((query.page || 1) * _limit) - _limit;
    const _sort: Array<string> = (query.sort || orderby).toString().split(":");
    const _search: any = query.q?.startsWith("{") && query.q?.endsWith("}") ? JSON.parse(query.q) : {};
    select.orderBy(_sort[1] == "1" ? asc(sql.identifier(_sort[0])) : desc(sql.identifier(_sort[0])))
    if (limit && _limit >= 1) {
        select.limit(sql`${_limit}`).offset(sql`${_page}`)
    }
    if (Object.keys(_search).length > 0) {
        select.where(
            or(
                ...Object.keys(_search).map((kv: string) => {
                    if (typeof _search[kv] == "object") {
                        const fieldKeys = Object.keys(_search[kv])
                        // {date: { between: [min, max] }}
                        if (String(fieldKeys[0]).toLowerCase() == "between") {
                            return between(sql.identifier(kv).getSQL(), _search[kv][fieldKeys[0][0]], _search[kv][fieldKeys[0][1]])
                        }
                    }
                    return ilike(sql.identifier(kv).getSQL(), `%${_search[kv]}%`)
                })
            )
        )
    }
    console.log(select.toSQL())
    return select;
}

export const populateFields = (obj: any, includeFields: Array<string> = [], isExclude: boolean = false) => {
    let _obj: any = {};
    for (const item of Object.keys(obj)) {
        if (isExclude) {
            if (!includeFields.includes(item)) {
                _obj[item] = obj[item]
            }
        } else {
            if (includeFields.includes(item)) {
                _obj[item] = obj[item]
            }
        }
    }
    return _obj
}

export function buildProjection(table: any, projection?: Record<string, 1>) {
    if (!projection) return table;
    return Object.fromEntries(
        Object.keys(projection).map((key) => {
            if (!(key in table)) {
                throw new Error(`Invalid column ${key}`);
            }
            return [key, table[key]];
        })
    );
}

export function buildJoinedProjection(
    baseTable: any,
    baseProjection: any,
    populate: Join[]
) {
    const projection: any = buildProjection(baseTable, baseProjection);

    for (const join of populate) {
        const joinTable = TABLES[join.collection];
        projection[join.collection] = buildProjection(
            joinTable,
            join.projection
        );
    }

    return projection;
}

export function applypopulate(
    query: any,
    baseTable: any,
    populate: Join[] = []
) {
    for (const join of populate) {
        const joinTable = TABLES[join.collection];
        if (!joinTable) throw new Error("Invalid join table");

        const on = eq(
            baseTable[join.on.localField],
            joinTable[join.on.foreignField]
        );

        switch (join.type) {
            case "inner":
                query = query.innerJoin(joinTable, on);
                break;
            case "left":
                query = query.leftJoin(joinTable, on);
                break;
            case "right":
                query = query.rightJoin(joinTable, on);
                break;
            case "full":
                query = query.fullJoin(joinTable, on);
                break;
        }
    }
    return query;
}

export function buildProjectionRecursive(
    table: any,
    projection?: Record<string, 1>,
    populate: Join[] = []
) {
    const result: any = {};

    if (projection) {
        for (const key of Object.keys(projection)) {
            result[key] = table[key];
        }
    }

    for (const join of populate) {
        const joinTable = TABLES[join.collection];
        result[join.collection] = buildProjectionRecursive(
            joinTable,
            join.projection,
            join.populate
        );
    }

    return result;
}

export function applypopulateRecursive(
    query: any,
    parentTable: any,
    populate: Join[] = []
) {
    for (const join of populate) {
        const joinTable = TABLES[join.collection];
        if (!joinTable) throw new Error("Invalid table");

        const condition = eq(
            parentTable[join.on.localField],
            joinTable[join.on.foreignField]
        );

        query =
            join.type === "inner"
                ? query.innerJoin(joinTable, condition)
                : query.leftJoin(joinTable, condition);

        if (join.populate?.length) {
            query = applypopulateRecursive(query, joinTable, join.populate);
        }
    }
    return query;
}

export function evaluateCondition(cond: Filter): boolean {
    if (!cond || typeof cond !== "object") {
        throw new Error("Invalid condition format");
    }

    const op = Object.keys(cond)[0];
    const args = (cond as any)[op];

    switch (op) {
        case "eq":
            return args[0] === args[1];
        case "ne":
            return args[0] !== args[1];
        case "gt":
            return args[0] > args[1];
        case "lt":
            return args[0] < args[1];
        case "gte":
            return args[0] >= args[1];
        case "lte":
            return args[0] <= args[1];
        case "between":
            return args[0] >= args[1] && args[0] <= args[2];
        case "in":
            return Array.isArray(args[1]) && args[1].includes(args[0]);
        case "nin":
            return Array.isArray(args[1]) && !args[1].includes(args[0]);
        case "and":
            if (!Array.isArray(args)) throw new Error("AND operator requires array");
            return args.every(evaluateCondition);
        case "or":
            if (!Array.isArray(args)) throw new Error("OR operator requires array");
            return args.some(evaluateCondition);
        case "not":
            return !evaluateCondition(args);
        default:
            throw new Error(`Unsupported condition operator: ${op}`);
    }
}

export function buildFilter(table: any, filter?: any): any {
    if (!filter) return undefined;

    if (filter.and) return and(...filter.and.map((f: any) => buildFilter(table, f)));
    if (filter.or) return or(...filter.or.map((f: any) => buildFilter(table, f)));

    const [[op, args]] = Object.entries(filter) as [string, any][];
    const [field, ...rest] = args;

    if (!(field in table)) throw new Error(`Invalid field: ${field}`);

    switch (op) {
        case "eq": return eq(table[field], rest[0]);
        case "ne": return ne(table[field], rest[0]);
        case "gt": return gt(table[field], rest[0]);
        case "gte": return gte(table[field], rest[0]);
        case "lt": return lt(table[field], rest[0]);
        case "lte": return lte(table[field], rest[0]);
        case "in": return inArray(table[field], rest[0]);
        case "nin": return notInArray(table[field], rest[0]);
        case "like": return ilike(table[field], rest[0]);
        case "between": return and(gte(table[field], rest[0]), lte(table[field], rest[1]));
        default: throw new Error(`Unsupported filter operator: ${op}`);
    }
}

export function buildHavingFilter(
    table: any,
    filter: Filter,
    aggregateSQLMap: Record<string, any>,
    groupFields: Set<string>
): any {
    if (!filter) return undefined;

    // Handle nested AND
    if ((filter as any).and) {
        return and(...(filter as any).and.map((f: Filter) => buildHavingFilter(table, f, aggregateSQLMap, groupFields)));
    }

    // Handle nested OR
    if ((filter as any).or) {
        return or(...(filter as any).or.map((f: Filter) => buildHavingFilter(table, f, aggregateSQLMap, groupFields)));
    }

    const [[op, args]] = Object.entries(filter) as [string, any][];
    const [field, ...rest] = args;

    let column: any;

    // 🔥 Use aggregate SQL if alias
    if (aggregateSQLMap[field]) {
        column = aggregateSQLMap[field];
    }
    // 🔥 Use table column only if it is grouped
    else if (groupFields.has(field)) {
        column = table[field];
    }
    else {
        throw new Error(`Invalid HAVING field: ${field}`);
    }

    switch (op) {
        case "eq": return eq(column, rest[0]);
        case "ne": return ne(column, rest[0]);
        case "gt": return gt(column, rest[0]);
        case "gte": return gte(column, rest[0]);
        case "lt": return lt(column, rest[0]);
        case "lte": return lte(column, rest[0]);
        case "between": return and(gte(column, rest[0]), lte(column, rest[1]));
        case "in": return inArray(column, rest[0]);
        case "nin": return notInArray(column, rest[0]);
        default:
            throw new Error(`Unsupported HAVING operator: ${op}`);
    }
}

export function buildSearch(table: any, search?: any) {
    if (!search?.term || !search.fields?.length) return undefined;

    const exprs = search.fields.map((field: any) => {
        if (!(field in table)) throw new Error(`Invalid search field: ${field}`);
        return ilike(table[field], `%${search.term}%`);
    });

    return or(...exprs);
}

export function combineConditions(table: any, filter?: any, search?: any) {
    const conditions: any[] = [];
    const f = buildFilter(table, filter);
    if (f) conditions.push(f);
    const s = buildSearch(table, search);
    if (s) conditions.push(s);

    return conditions.length ? and(...conditions) : undefined;
}

export function applyPopulateRecursive(query: any, parentTable: any, populate: any[] = []) {
    for (const p of populate) {
        const table = TABLES[p.collection];

        const joinBase = eq(parentTable[p.on.localField], table[p.on.foreignField]);
        const extraCond = combineConditions(table, p.filter, p.search);
        const joinCond = extraCond ? and(joinBase, extraCond) : joinBase;

        query = p.type === "inner" ? query.innerJoin(table, joinCond) : query.leftJoin(table, joinCond);

        if (p.populate?.length) {
            query = applyPopulateRecursive(query, table, p.populate);
        }
    }

    return query;
}

export function compileQuery(db: Db | Transaction, q: Query) {
    if (q.raw) {
        // raw SQL
        return db.execute(sql.raw(q.raw));
    }

    if (q.procedureCall) {
        const args = q.procedureCall.args?.map(a => sql.identifier(a)) || [];
        return db.execute(sql`CALL ${sql.raw(q.procedureCall.name)}(${sql.join(args)})`);
    }

    if (q.functionCall) {
        const args = q.functionCall.args?.map(a => sql.identifier(a)) || [];
        return db.execute(sql`SELECT ${sql.raw(q.functionCall.name)}(${sql.join(args)})`);
    }
    // Normal table query
    const table = TABLES[q.collection || ""];
    if (!table) throw new Error(`Invalid table: ${q.collection}`);
    let selection: Record<string, any> = {
        ...buildProjectionRecursive(table, q.projection, q.populate)
    }
    let aggSelection: Record<string, any> = {}
    if (q.aggregate && Object.keys(q.aggregate).length) {
        for (const [alias, aggDef] of Object.entries(q.aggregate)) {
            const col = aggDef.field ? table[aggDef.field] : sql.identifier("*");
            switch (aggDef.fn) {
                case "sum":
                    aggSelection[alias] = sql`SUM(${col})`;
                    break;
                case "avg":
                    aggSelection[alias] = sql`AVG(${col})`;
                    break;
                case "min":
                    aggSelection[alias] = sql`MIN(${col})`;
                    break;
                case "max":
                    aggSelection[alias] = sql`MAX(${col})`;
                    break;
                case "count":
                    if (aggDef.distinct && aggDef.field)
                        aggSelection[alias] = sql`COUNT(DISTINCT ${table[aggDef.field]})`;
                    else
                        aggSelection[alias] = sql`COUNT(${col})`;
                    break;
                default:
                    throw new Error(`Unsupported aggregate function: ${aggDef.fn}`);
            }
            selection[alias] = aggSelection[alias].as(alias)
        }
    }
    let select: any = db.select(selection).from(table);
    // Filters + search
    const cond = combineConditions(table, q.filter, q.search);
    if (cond) {
        select = select.where(cond);
    }

    // Apply JOINs recursively
    select = applyPopulateRecursive(select, table, q.populate || []);

    // GroupBy and having
    if (q.groupBy && q.groupBy.length) {
        select = select.groupBy(...q.groupBy.map(f => table[f]));
    }
    if (q.having) {
        const aggregateAliases = new Set<string>(q.aggregate ? Object.keys(q.aggregate) : []);
        const groupFields = new Set<string>(q.groupBy || []);
        const allowedHavingFields = new Set<string>([...aggregateAliases, ...groupFields]);
        select = select.having(buildHavingFilter(table, q.having, aggSelection, allowedHavingFields));
    }

    // Sorting / Pagination
    if (q.query?.sort) {
        const [field, dir] = q.query.sort.split(":");
        const tableField = field.split(".")
        if (tableField.length > 1) {
            const _sortTable = TABLES[tableField[0]]
            select = select.orderBy(dir === "1" ? asc(_sortTable[tableField[1]]) : desc(_sortTable[tableField[1]]));
        } else {
            select = select.orderBy(dir === "1" ? asc(sql.identifier(tableField[0])) : desc(sql.identifier(tableField[0])));
        }
    }

    select = select.limit(q.query?.limit || 10);
    select = select.offset(((q.query?.page || 1) - 1) * (q.query?.limit || 0));
    console.log("sql", select.toSQL())
    return select;
}


// export function compileQueryOld(db: Db, q: Query) {
//     const baseTable = TABLES[q.collection];

//     let dbQuery: any = db
//         .select(buildProjectionRecursive(baseTable, q.projection, q.populate))
//         .from(baseTable);

//     const rootCond = combineConditions(baseTable, q.filter, q.search);
//     if (rootCond) dbQuery = dbQuery.where(rootCond);

//     dbQuery = applyPopulateRecursive(dbQuery, baseTable, q.populate || []);

//     return dbQuery;
// }
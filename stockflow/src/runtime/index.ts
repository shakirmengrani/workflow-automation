import { buildFilter, compileQuery, TABLES, evaluateCondition } from "../helper/query.model";
import { loadFunctionByName, loadQueryByName, resolveTemplate } from "../helper/yaml.loader";
import { systemFunctions } from "./system-functions";
import { Db, Transaction } from "../db";
import { RlsContext } from "../middleware/rls";
import { buildZodSchema } from "../helper/validationSchema";

type ExecutionContext = {
    params: Record<string, any>;
    steps: Record<string, any>;
    now: Date;
    db: Db;
    rlsContext?: RlsContext; // optional for passing RLS context to nested calls
    loopItem?: any; // optional for loops
};

async function executeStep(step: any, context: ExecutionContext): Promise<any> {
    const handler = stepHandlers[step.type];
    if (!handler) throw new Error(`Unsupported step type: ${step.type}`);
    return handler(step, context);
}

const stepHandlers: Record<string, (step: any, context: ExecutionContext) => Promise<any>> = {
    // ================= CALL =================
    call: async (step, context) => {
        const fn = systemFunctions[step.function];
        if (!fn) throw new Error(`Function not allowed: ${step.function}`);
        const args = resolveTemplate(step.with || {}, context);
        return await fn(args, context);
    },

    // ================= MAP =================
    map: async (step, context) => resolveTemplate(step.template, context),

    // ================= EDIT / TRANSFORM FIELDS =================
    editField: async (step, context) => {
        const targetObject = resolveTemplate(step.with?.object || {}, context);
        const fields = resolveTemplate(step.with?.fields || {}, context);
        if (!targetObject || typeof targetObject !== "object") {
            throw new Error("editField requires a valid object to edit");
        }
        const result = { ...targetObject, ...fields }; // merge/overwrite fields
        // Return the edited object
        return result;
    },

    // ================= REFERENCE =================
    reference: async (step, context) => {
        const args = resolveTemplate(step.with || {}, context);
        // Pass current transaction to keep everything atomic
        return await executeFunction(context.db, step.file, args, context.rlsContext);
    },
    // ================= QUERY =================
    query: async (step, context) => {
        const db = context.db;
        const queryDef = step.source ? loadQueryByName(step.source) : step.with;
        const injected = resolveTemplate(queryDef, context);
        console.log("injected", injected)
        return await compileQuery(db, injected);
    },

    // ================= PERSIST =================
    persist: async (step, context) => {
        const db = context.db;
        if (!Array.isArray(step.actions)) throw new Error("Persist step must contain 'actions'");
        const results: any[] = [];
        await db.transaction(async (tx: Transaction) => {
            try {
                await tx.execute(
                    `select set_config('request.jwt.claims', '${JSON.stringify(context.rlsContext?.claims || {})}', false), set_config('request.jwt.claim.sub', '${context.rlsContext?.userId ?? ""}', false), set_config('request.jwt.claim.role', '${context.rlsContext?.role || process.env.DATABASE_ROLE || "anon"}', false)`,
                );
                for (const action of step.actions) {
                    const table = TABLES[action.collection];
                    if (!table) throw new Error(`Unknown collection: ${action.collection}`);
                    const mode = action.mode;
                    if (mode === "insert") {
                        const doc = resolveTemplate(action.document, context);
                        const arr = Array.isArray(doc) ? doc : [doc];
                        for (const d of arr) {
                            const r: any = await tx.insert(table).values(d).returning();
                            results.push(r[0]);
                        }
                    } else if (mode === "update") {
                        const filter = resolveTemplate(action.filter, context);
                        const doc = resolveTemplate(action.document, context);
                        const r = await tx.update(table).set(doc).where(buildFilter(table, filter)).returning();
                        results.push(r[0]);
                    } else if (mode === "delete") {
                        const filter = resolveTemplate(action.filter, context);
                        const r = await tx.delete(table).where(buildFilter(table, filter));
                        results.push(r);
                    }else if(mode == "upsert"){
                        const doc = resolveTemplate(action.document, context);
                        const r: any = await tx.insert(table).values(doc).onConflictDoNothing().returning();
                        results.push(r[0]);                        
                    } else {
                        throw new Error(`Unsupported persist mode: ${mode}`);
                    }
                }
            } catch (err) {
                console.error("Transaction error:", err);
                throw err;
            }
        });
        return results;
    },

    // ================= CONDITION =================
    condition: async (step, context) => {
        const valid = evaluateCondition(resolveTemplate(step.if, context));
        const branch = valid ? step.then : step.else;
        console.log(`Condition evaluated to ${valid}. Executing ${branch ? branch.length : 0} steps in the ${valid ? "then" : "else"} branch.`);
        if (branch) {
            for (const s of branch) {
                const result = await executeStep(s, context);
                if (s.name) context.steps[s.name] = result;
            }
        }
        return valid;
    },

    // ================= LOOP =================
    loop: async (step, context) => {
        const array = resolveTemplate(step.items, context);
        if (!Array.isArray(array)) throw new Error("Loop step requires array");

        const results: any[] = [];
        for (const item of array) {
            const loopContext: ExecutionContext = { ...context, loopItem: item };
            for (const loopStep of step.steps) {
                const result = await executeStep(loopStep, loopContext);
                if (loopStep.name) loopContext.steps[loopStep.name] = result;
                results.push(result);
            }
        }
        return results.flat();
    },
};

export async function executeFunction(db: Db, name: string, params: any, rlsContext?: RlsContext): Promise<any> {
    const yamlDef = loadFunctionByName(name);
    try {
        const context: ExecutionContext = { params, steps: {}, now: new Date(), db, rlsContext };
        const validateParams = buildZodSchema(yamlDef.params).safeParse(context.params)
        if(!validateParams.success){
            return validateParams.error?.issues
        }
        for (const step of yamlDef.steps) {
            try {
                const result = await executeStep(step, context);
                if (step.name) context.steps[step.name] = result;
                console.log(`Step "${step.name || step.type}" result:`, result);
            } catch (err) {
                console.error(`Error executing step "${step.name}" of function "${name}":`, err);
                throw new Error(`Execution halted at step "${step.name}" due to error: ${err}`);
            }
        }
        return resolveTemplate(yamlDef.return, context);
    } catch (err) {
        console.error(`Transaction failed for "${name}":`, err);
        throw new Error(`Transaction failed for "${name}": ${err}`);
    }
}
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import ms from "ms";

export type FieldMapping =
    | string
    | { value: any }
    | { calc: string };

export type FieldMap = Record<string, FieldMapping>;

export function evaluateExpression(expr: string, context: Record<string, number>): number {
    const replaced = expr.replace(/\b\w+\b/g, (key) => {
        if (context[key] !== undefined) return context[key].toString();
        return "0";
    });
    try {
        return new Function(`return ${replaced};`)();
    } catch (err) {
        console.error("Failed to evaluate expression:", expr, context, err);
        return 0;
    }
}

export const systemFunctions: any = {
    // ---------- Utility ----------
    createJWT: async ({ payload, expiresIn }: { payload: string, expiresIn: number | ms.StringValue }) =>{
        return jwt.sign(JSON.parse(payload), process.env.JWT_SECRET!, { expiresIn })
    },
    hash: async ({ value }: { value: string }) => bcrypt.hash(value, 10),
    uuid: () => crypto.randomUUID(),
    now: () => new Date(),
    randomNumber: ({ length = 6 }) => Math.floor(10 ** (length - 1) + Math.random() * 9 * 10 ** (length - 1)),
    merge: ({ a, b }: { a: Record<string, any>, b: Record<string, any> }) => {
        if (!a) a = {};
        if (!b) b = {};
        return { ...a, ...b };
    },

    // ---------- List Generation ----------
    generateList: async ({ items, fieldMap }: { items: Array<Record<string, any>>; fieldMap: FieldMap }) => {
        const results: any[] = [];
        for (const item of items) {
            const doc: Record<string, any> = {};
            for (const [targetField, mapping] of Object.entries(fieldMap)) {
                if (typeof mapping === "string") doc[targetField] = item[mapping];
                else if ("calc" in mapping) {
                    const numericContext: Record<string, number> = {};
                    Object.entries(item).forEach(([k, v]) => {
                        if (typeof v === "number") numericContext[k] = v;
                    });
                    doc[targetField] = evaluateExpression(mapping.calc, numericContext);
                } else if ("value" in mapping) doc[targetField] = mapping.value;
            }
            results.push(doc);
        }
        return results;
    },

    // ---------- Aggregation ----------
    aggregate: ({ items, operations }: { items: any[]; operations: Record<string, string> }) => {
        const result: Record<string, number> = {};

        if (!Array.isArray(items)) items = [];

        for (const [key, expr] of Object.entries(operations)) {
            // SUM
            if (/^sum\((.*?)\)$/.test(expr)) {
                const field = expr.match(/^sum\((.*?)\)$/)![1];
                result[key] = items.reduce((acc, i) => acc + (i[field] ?? 0), 0);
            }
            // AVG
            else if (/^avg\((.*?)\)$/.test(expr)) {
                const field = expr.match(/^avg\((.*?)\)$/)![1];
                const vals = items.map(i => i[field] ?? 0);
                result[key] = vals.reduce((a, b) => a + b, 0) / (vals.length || 1);
            }
            // MAX
            else if (/^max\((.*?)\)$/.test(expr)) {
                const field = expr.match(/^max\((.*?)\)$/)![1];
                result[key] = Math.max(...items.map(i => i[field] ?? Number.NEGATIVE_INFINITY));
            }
            // MIN
            else if (/^min\((.*?)\)$/.test(expr)) {
                const field = expr.match(/^min\((.*?)\)$/)![1];
                result[key] = Math.min(...items.map(i => i[field] ?? Number.POSITIVE_INFINITY));
            }
            // COUNT
            else if (/^count\((.*?)\)$/.test(expr)) {
                const field = expr.match(/^count\((.*?)\)$/)![1];
                if (field === "*") {
                    result[key] = items.length;
                } else {
                    result[key] = items.filter(i => i[field] !== undefined && i[field] !== null).length;
                }
            }
            // fallback: treat as numeric expression using first item
            else {
                result[key] = evaluateExpression(expr, items[0] || {});
            }
        }

        return result;
    },

    // ---------- External ----------
    httpPost: async ({ url, method, body }: { url: string; method: string; body: any }) => {
        const response = await fetch(url, {
            method,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
        });
        return response.json();
    },
};

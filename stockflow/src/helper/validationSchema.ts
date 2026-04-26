import { z } from "zod";

function buildFieldSchema(config: any): any {
    let schema: any;

    switch (config.type) {
        case "string":
            schema = z.coerce.string();
            break;

        case "number":
            schema = z.coerce.number();
            break;

        case "boolean":
            schema = z.coerce.boolean();
            break;

        case "any":
            schema = z.any();
            break;

        case "object":
            schema = buildObjectSchema(config.properties || {});
            break;

        case "array":
            if (!config.items) {
                schema = z.array(z.any());
            } else {
                schema = z.array(buildFieldSchema(config.items));
            }
            break;

        default:
            schema = z.any();
    }

    // Default value
    if (config.default !== undefined) {
        schema = schema.default(config.default);
    }

    // Optional handling
    if (!config.required) {
        schema = schema.optional();
    }

    return schema;
}

function buildObjectSchema(params: Record<string, any>) {
    const shape: Record<string, any> = {};

    for (const [key, config] of Object.entries(params)) {
        shape[key] = buildFieldSchema(config);
    }

    return z.object(shape).strict();
}

export function buildZodSchema(params: any) {
    if (!params) return z.object({});

    return buildObjectSchema(params);
}
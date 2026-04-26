import fs from "fs";
import path from "path";
import YAML from "yaml";
import { buildZodSchema } from "./validationSchema";

const ROOT = process.cwd();
const cache = new Map<string, any>();

function validateName(name: string) {
    if (!/^[a-zA-Z0-9_-]+$/.test(name)) throw new Error("Invalid file name");
}

function loadYaml(folder: string, name: string) {
    const key = `${folder}/${name}`;
    if (cache.has(key)) return cache.get(key);
    const filePath = path.join(ROOT, "data", folder, `${name}.yml`);
    if (!fs.existsSync(filePath)) throw new Error(`YAML file not found: ${filePath}`);
    name = name.split("/").slice(-1)[0]; // only validate the last part of the path
    validateName(name);
    const parsed = YAML.parse(fs.readFileSync(filePath, "utf8"));
    // cache.set(key, parsed);
    return parsed;
}

export function loadSkillFiles() {
    const FUNCTIONS_DIR = path.join(ROOT,"data")
    const files = fs.readdirSync(FUNCTIONS_DIR, { recursive: true });
    const skills: Array<any> = [];
    for (const file of files.filter((file: any) => fs.statSync(path.join(ROOT,"data", file)).isFile())){
        const _filename: any = (file as string).split("/").pop()
        const _folder = (file as string).replaceAll(_filename, "")
        const parsed = loadYaml(_folder, (_filename as string).replaceAll(".yml", ""))
        if(parsed.skill == true){
            const _skill: any = {
                name: parsed.name,
                title: parsed.title,
                description: parsed.description || "no description",
                inputSchema: parsed.params ? buildZodSchema(parsed.params) : {},
                path: file
            };
            skills.push(_skill);
        }
    }
    return skills;
}

export const loadFunctionByName = (name: string) => loadYaml("functions", name);
export const loadQueryByName = (name: string) => loadYaml("queries", name);

export function resolveTemplate(value: any, context: any): any {
    if (typeof value === "string") {
        const singleMatch = value.match(/^\{\{(.*?)\}\}$/);
        if (singleMatch) {
            const keys = singleMatch[1].trim().split(".").flatMap(k => {
                const match = k.match(/^(\w+)\[(\d+)\]$/);
                return match ? [match[1], Number(match[2])] : [k];
            });
            let val: any = context;
            for (const key of keys) {
                if (val === undefined || val === null) return undefined;
                val = val[key];
            }
            return val;
        }
        return value.replace(/\{\{(.*?)\}\}/g, (_, path) => {
            const keys = path.trim().split(".").flatMap((k: any) => {
                const match = k.match(/^(\w+)\[(\d+)\]$/);
                return match ? [match[1], Number(match[2])] : [k];
            });
            let val: any = context;
            for (const key of keys) {
                if (val === undefined || val === null) return "";
                val = val[key];
            }
            return val !== undefined && val !== null ? val : "";
        });
    }
    if (Array.isArray(value)) return value.map(v => resolveTemplate(v, context));
    if (typeof value === "object" && value !== null) {
        const obj: any = {};
        for (const key in value) if (Object.prototype.hasOwnProperty.call(value, key)) obj[key] = resolveTemplate(value[key], context);
        return obj;
    }
    return value;
}

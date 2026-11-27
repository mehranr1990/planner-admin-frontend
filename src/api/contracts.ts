import generated from './catalog.json';
import type { operations } from './schema';

export interface Schema {
  $ref?: string;
  type?: string | string[];
  properties?: Record<string, Schema>;
  required?: string[];
  additionalProperties?: boolean | Schema;
  propertyNames?: Schema;
  items?: Schema;
  anyOf?: Schema[];
  oneOf?: Schema[];
  allOf?: Schema[];
  enum?: unknown[];
  const?: unknown;
  default?: unknown;
  format?: string;
  pattern?: string;
  minLength?: number;
  maxLength?: number;
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
  exclusiveMaximum?: number;
  minItems?: number;
  maxItems?: number;
  minProperties?: number;
  maxProperties?: number;
}
export type OperationId = keyof operations;
export interface Operation {
  id: OperationId;
  method: string;
  path: string;
  capability: string;
  modules: string[];
  parameters: Array<{ in: string; name: string; required?: boolean; schema: Schema }>;
  body: Schema | null;
  response: Schema | null;
  media: string;
}
export const CATALOG = generated as unknown as {
  revision: string;
  operations: Operation[];
  schemas: Record<string, Schema>;
  maintenance: Schema;
};
export const OPERATIONS = CATALOG.operations;
export function resolveSchema(schema: Schema): Schema {
  return schema.$ref ? resolveSchema(CATALOG.schemas[schema.$ref]) : schema;
}
type ParametersOf<O extends OperationId> = operations[O] extends { parameters: infer P } ? P : never;
type Parameter<O extends OperationId, K extends string> = K extends keyof ParametersOf<O> ? NonNullable<ParametersOf<O>[K]> : never;
type Part<K extends string, V> = [V] extends [never]
  ? { [P in K]?: never }
  : Record<never, never> extends V
    ? { [P in K]?: V }
    : { [P in K]: V };
type BodyOf<O extends OperationId> = operations[O] extends { requestBody?: { content: { 'application/json': infer B } } } ? B : never;
export type RequestOf<O extends OperationId> = Part<'path', Parameter<O, 'path'>> &
  Part<'query', Parameter<O, 'query'>> &
  Part<'body', BodyOf<O>>;
export type ResponseOf<O extends OperationId> = operations[O] extends { responses: { 200: { content: infer C } } } ? C[keyof C] : void;

/** Runtime validation at dynamic form and response boundaries; never coerce money strings. */
export function schemaIssues(raw: Schema, value: unknown, path = '', depth = 0): Array<{ path: string; code: string }> {
  if (depth > 40) return [{ path, code: 'Invalid value' }];
  const s = resolveSchema(raw);
  const issue = (code: string) => [{ path, code }];
  if (s.const !== undefined && value !== s.const) return issue('Invalid value');
  if (s.enum && !s.enum.includes(value)) return issue('Invalid value');
  const alternatives = s.oneOf ?? s.anyOf;
  if (alternatives) {
    const matches = alternatives.filter((a) => schemaIssues(a, value, path, depth + 1).length === 0);
    if (!matches.length || (s.oneOf && matches.length !== 1)) return issue('Invalid value');
  }
  if (s.allOf) {
    const errs = s.allOf.flatMap((a) => schemaIssues(a, value, path, depth + 1));
    if (errs.length) return errs;
  }
  const types = Array.isArray(s.type) ? s.type : s.type ? [s.type] : [];
  const actual = value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value;
  if (types.length && !types.includes(actual) && !(actual === 'number' && types.includes('integer') && Number.isSafeInteger(value)))
    return issue('Invalid value');
  if (typeof value === 'string') {
    if ((s.minLength !== undefined && [...value].length < s.minLength) || (s.maxLength !== undefined && [...value].length > s.maxLength))
      return issue('Invalid length');
    if (s.pattern && !new RegExp(s.pattern).test(value)) return issue('Invalid value');
    if (s.format === 'uuid' && !/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(value)) return issue('Invalid value');
    if (s.format === 'date-time' && (!Number.isFinite(Date.parse(value)) || !value.endsWith('Z')))
      return issue('Enter a UTC date and time');
    if (s.format === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return issue('Invalid value');
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || (types.includes('integer') && !Number.isSafeInteger(value))) return issue('Invalid value');
    if (
      (s.minimum !== undefined && value < s.minimum) ||
      (s.maximum !== undefined && value > s.maximum) ||
      (s.exclusiveMinimum !== undefined && value <= s.exclusiveMinimum) ||
      (s.exclusiveMaximum !== undefined && value >= s.exclusiveMaximum)
    )
      return issue('Outside the allowed range');
  }
  if (Array.isArray(value)) {
    if ((s.minItems !== undefined && value.length < s.minItems) || (s.maxItems !== undefined && value.length > s.maxItems))
      return issue('Outside the allowed range');
    return s.items ? value.flatMap((v, i) => schemaIssues(s.items!, v, `${path}.${i}`, depth + 1)) : [];
  }
  if (value && typeof value === 'object') {
    const v = value as Record<string, unknown>;
    const keys = Object.keys(v);
    if (
      (s.minProperties !== undefined && keys.length < s.minProperties) ||
      (s.maxProperties !== undefined && keys.length > s.maxProperties)
    )
      return issue('Outside the allowed range');
    const errors = (s.required ?? []).filter((k) => v[k] === undefined).map((k) => ({ path: `${path}.${k}`, code: 'Required' }));
    for (const [key, item] of Object.entries(v)) {
      if (item === undefined) continue; // JSON and query serializers omit undefined optional fields.
      const child = s.properties?.[key];
      if (child) errors.push(...schemaIssues(child, item, `${path}.${key}`, depth + 1));
      else if (s.additionalProperties === false) errors.push({ path: `${path}.${key}`, code: 'Unsupported field' });
      else if (typeof s.additionalProperties === 'object')
        errors.push(...schemaIssues(s.additionalProperties, item, `${path}.${key}`, depth + 1));
      if (s.propertyNames) errors.push(...schemaIssues(s.propertyNames, key, `${path}.${key}`, depth + 1));
    }
    return errors;
  }
  return [];
}
export function parameterSchema(op: Operation, location: string): Schema {
  const params = op.parameters.filter((p) => p.in === location);
  return {
    type: 'object',
    properties: Object.fromEntries(params.map((p) => [p.name, p.schema])),
    required: params.filter((p) => p.required).map((p) => p.name),
    additionalProperties: false,
  };
}
export function operationFor(method: string, relative: string): Operation {
  const op = OPERATIONS.find((o) => o.method === method && o.path === `/api/v1/admin/${relative}`);
  if (!op) throw new Error(`Unmapped approved operation ${method} ${relative}`);
  return op;
}
export function relativePath(op: Operation): string {
  return op.path.replace('/api/v1/admin/', '');
}

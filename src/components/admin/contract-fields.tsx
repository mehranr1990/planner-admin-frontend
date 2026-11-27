'use client';

import { useState } from 'react';
import { resolveSchema, schemaIssues, type Schema } from '@/api/contracts';
import { useI18n } from '@/core/prefs';
import { contractLabel } from '@/i18n/contract-labels';
import { Button } from '@/components/og';
import { Fld, Inp, Sel, Ta } from './forms';
import { Box } from './primitives';

/** Only server-declared defaults and string discriminators. Acknowledgements stay unchecked. */
export function initialValue(raw: Schema): unknown {
  const schema = resolveSchema(raw);
  if (schema.const !== undefined) return schema.const === true ? false : schema.const;
  if (schema.default !== undefined) return structuredClone(schema.default);
  const branch = schema.oneOf?.[0] ?? schema.anyOf?.[0];
  if (branch) return initialValue(branch);
  if (schema.type === 'object')
    return Object.fromEntries(
      Object.entries(schema.properties ?? {})
        .filter(([k]) => schema.required?.includes(k))
        .map(([k, s]) => [k, initialValue(s)])
        .filter(([, v]) => v !== undefined),
    );
  if (schema.type === 'array') return [];
  if (schema.type === 'null') return null;
  return undefined;
}

interface Props {
  schema: Schema;
  value: unknown;
  onChange: (v: unknown) => void;
  name?: string;
  path?: string;
  required?: boolean;
  errors?: Record<string, string>;
  depth?: number;
}
function branchFor(branches: Schema[], value: unknown): number {
  const obj = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  const discriminator = branches.findIndex((b) =>
    Object.entries(resolveSchema(b).properties ?? {}).some(
      ([k, s]) => (s.const !== undefined && obj[k] === s.const) || (s.enum && s.enum.includes(obj[k])),
    ),
  );
  if (discriminator >= 0) return discriminator;
  const exact = branches.findIndex((b) => !schemaIssues(b, value).length);
  if (exact >= 0) return exact;
  const type = value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value;
  return Math.max(
    0,
    branches.findIndex((b) => resolveSchema(b).type === type),
  );
}

/** Controlled structured editor using existing Ocean Glass controls; no raw JSON or secret configuration. */
export function ContractFields({ schema: raw, value, onChange, name = '', path = '', required = true, errors = {}, depth = 0 }: Props) {
  const { lang, t, tf } = useI18n();
  const schema = resolveSchema(raw);
  const alternatives = schema.oneOf ?? schema.anyOf;
  if (depth > 30) return <Box tone="warning">{t('The value exceeds the supported nesting depth.')}</Box>;
  const label = contractLabel(name, lang);
  if (alternatives)
    return <VariantField key={path} {...{ schema, value, onChange, name, path, required, errors, depth }} branches={alternatives} />;
  if (Array.isArray(schema.type)) {
    return (
      <VariantField
        {...{ schema, value, onChange, name, path, required, errors, depth }}
        branches={schema.type.map((type) => ({ ...schema, type }))}
      />
    );
  }
  if (!required && value === undefined)
    return (
      <div className="row wrap" style={{ gap: 8 }}>
        <Button
          size="sm"
          variant="ghost"
          onClick={() =>
            onChange(
              initialValue(schema) ??
                (schema.type === 'object' ? {} : schema.type === 'array' ? [] : schema.type === 'boolean' ? false : ''),
            )
          }
        >
          {tf('Add {field}', { field: label })}
        </Button>
      </div>
    );
  const remove = !required ? (
    <Button size="sm" variant="ghost" onClick={() => onChange(undefined)}>
      {t('Omit optional value')}
    </Button>
  ) : null;
  const error = errors[path];
  const childProps = { errors, depth: depth + 1 };
  if (schema.type === 'object' || schema.properties) {
    const object = (value && typeof value === 'object' && !Array.isArray(value) ? value : {}) as Record<string, unknown>;
    const set = (key: string, v: unknown) => {
      const next = { ...object };
      if (v === undefined) delete next[key];
      else next[key] = v;
      onChange(next);
    };
    return (
      <fieldset className="col" style={{ border: '1px solid var(--line)', borderRadius: 'var(--r-md)', padding: 12, gap: 12, minWidth: 0 }}>
        {name ? <legend className="sub">{label}</legend> : null}
        {Object.entries(schema.properties ?? {}).map(([key, field]) => (
          <ContractFields
            key={key}
            schema={field}
            value={object[key]}
            onChange={(v) => set(key, v)}
            name={key}
            path={`${path}.${key}`}
            required={schema.required?.includes(key) ?? false}
            {...childProps}
          />
        ))}
        {typeof schema.additionalProperties === 'object' ? (
          <RecordFields
            schema={schema.additionalProperties}
            value={object}
            known={Object.keys(schema.properties ?? {})}
            set={set}
            path={path}
            errors={errors}
            depth={depth + 1}
            max={schema.maxProperties}
          />
        ) : null}
        {error ? (
          <span className="dng-c" role="alert">
            {t(error)}
          </span>
        ) : null}
        {remove}
      </fieldset>
    );
  }
  if (schema.type === 'array') {
    const array = Array.isArray(value) ? value : [];
    return (
      <fieldset className="col" style={{ border: '1px solid var(--line)', borderRadius: 'var(--r-md)', padding: 12, gap: 10, minWidth: 0 }}>
        <legend className="sub">{label}</legend>
        {array.map((v, index) => (
          <div key={index} className="col" style={{ gap: 6 }}>
            <ContractFields
              schema={schema.items ?? {}}
              value={v}
              onChange={(next) => onChange(array.map((old, i) => (i === index ? next : old)))}
              name={name}
              path={`${path}.${index}`}
              {...childProps}
            />
            <Button size="sm" variant="ghost" onClick={() => onChange(array.filter((_, i) => i !== index))}>
              {t('Remove')}
            </Button>
          </div>
        ))}
        <Button
          size="sm"
          onClick={() => onChange([...array, initialValue(schema.items ?? {}) ?? ''])}
          disabled={schema.maxItems !== undefined && array.length >= schema.maxItems}
        >
          {t('Add item')}
        </Button>
        {error ? (
          <span className="dng-c" role="alert">
            {t(error)}
          </span>
        ) : null}
        {remove}
      </fieldset>
    );
  }
  if (schema.type === 'null')
    return (
      <Fld label={label}>
        <span className="sub">{t('No value')}</span>
        {remove}
      </Fld>
    );
  if (!schema.type && schema.const === undefined && !schema.enum)
    return (
      <VariantField
        {...{ schema, value, onChange, name, path, required, errors, depth }}
        branches={[
          { type: 'string' },
          { type: 'integer', minimum: -Number.MAX_SAFE_INTEGER, maximum: Number.MAX_SAFE_INTEGER },
          { type: 'boolean' },
          { type: 'null' },
          { type: 'object', additionalProperties: {} },
          { type: 'array', items: {} },
        ]}
      />
    );
  const options = schema.enum ?? (schema.const !== undefined ? [schema.const] : undefined);
  const help =
    schema.format === 'date-time'
      ? 'Enter an ISO UTC timestamp. Display dates use your calendar and timezone.'
      : /amount|subtotal|maximum/i.test(name) && schema.type === 'string' && schema.pattern
        ? 'Exact integer minor units. Currency is kept separate.'
        : undefined;
  return (
    <Fld label={label} req={required} opt={!required} err={error} help={help} group={schema.type === 'boolean'}>
      {schema.type === 'boolean' || typeof schema.const === 'boolean' ? (
        <label className="row" style={{ gap: 8 }}>
          <input className="chk" type="checkbox" checked={value === true} onChange={(e) => onChange(e.target.checked)} aria-label={label} />
          <span>{t(value === true ? 'Yes' : 'No')}</span>
        </label>
      ) : options ? (
        <Sel
          aria-label={label}
          value={value === undefined ? '' : String(value)}
          opts={[['', 'Choose a value'], ...options.map((o): [string, string] => [String(o), contractLabel(String(o), lang)])]}
          onValue={(v) => onChange(options.find((o) => String(o) === v))}
        />
      ) : schema.type === 'string' && (schema.maxLength ?? 0) > 500 && schema.format === undefined ? (
        <Ta aria-label={label} value={typeof value === 'string' ? value : ''} maxLength={schema.maxLength} onValue={onChange} />
      ) : (
        <Inp
          aria-label={label}
          type={schema.type === 'integer' || schema.type === 'number' ? 'number' : schema.format === 'email' ? 'email' : 'text'}
          ltr={schema.format !== undefined || /id$|fingerprint|currency|amount|subtotal|reference|key$/i.test(name)}
          value={typeof value === 'string' || typeof value === 'number' ? value : ''}
          min={schema.minimum ?? (schema.exclusiveMinimum !== undefined ? schema.exclusiveMinimum + 1 : undefined)}
          max={schema.maximum}
          step={schema.type === 'integer' ? 1 : undefined}
          minLength={schema.minLength}
          maxLength={schema.maxLength}
          onValue={(v) => onChange(schema.type === 'integer' || schema.type === 'number' ? (v === '' ? undefined : Number(v)) : v)}
        />
      )}
      {remove}
    </Fld>
  );
}

function VariantField(props: Props & { branches: Schema[] }) {
  const { lang, t } = useI18n();
  const [index, setIndex] = useState(() => branchFor(props.branches, props.value));
  const branch = resolveSchema(props.branches[index]);
  return (
    <div className="col" style={{ gap: 8 }}>
      <Fld label={contractLabel(props.name ?? 'type', lang)}>
        <Sel
          aria-label={`${contractLabel(props.name ?? 'type', lang)} ${t('Variant')}`}
          value={String(index)}
          opts={props.branches.map((b, i) => {
            const schema = resolveSchema(b);
            const discriminator = Object.values(schema.properties ?? {}).find((s) => s.const !== undefined)?.const;
            return [String(i), contractLabel(String(discriminator ?? schema.const ?? schema.type ?? 'value'), lang)];
          })}
          onValue={(v) => {
            const i = Number(v);
            setIndex(i);
            props.onChange(initialValue(props.branches[i]) ?? '');
          }}
        />
      </Fld>
      <ContractFields {...props} key={index} schema={branch} />
    </div>
  );
}

function RecordFields({
  schema,
  value,
  known,
  set,
  path,
  errors,
  depth,
  max,
}: {
  schema: Schema;
  value: Record<string, unknown>;
  known: string[];
  set: (k: string, v: unknown) => void;
  path: string;
  errors: Record<string, string>;
  depth: number;
  max?: number;
}) {
  const { t } = useI18n();
  const [key, setKey] = useState('');
  return (
    <>
      {Object.entries(value)
        .filter(([k]) => !known.includes(k))
        .map(([k, v]) => (
          <div className="col" key={k} style={{ gap: 6 }}>
            <code dir="ltr">{k}</code>
            <ContractFields
              schema={schema}
              value={v}
              name="value"
              path={`${path}.${k}`}
              errors={errors}
              depth={depth}
              onChange={(next) => set(k, next)}
            />
            <Button size="sm" onClick={() => set(k, undefined)}>
              {t('Remove')}
            </Button>
          </div>
        ))}
      <div className="row wrap" style={{ gap: 8 }}>
        <Inp aria-label={t('Entry key')} value={key} ltr onValue={setKey} />
        <Button
          size="sm"
          disabled={
            !key.trim() ||
            ['__proto__', 'constructor', 'prototype'].includes(key) ||
            key in value ||
            (max !== undefined && Object.keys(value).length >= max)
          }
          onClick={() => {
            set(key.trim(), initialValue(schema) ?? '');
            setKey('');
          }}
        >
          {t('Add entry')}
        </Button>
      </div>
    </>
  );
}

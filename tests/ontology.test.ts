/**
 * The safety ontology follows the first-party namespace rule
 * (`https://linked.cm/ont/{slug}/`), ships its terms as Turtle, and the package's shapes agree
 * with that data under the shape check `linked build` runs.
 */
import { describe, expect, it } from 'vitest';
import { Prefix } from '@_linked/core/utils/Prefix';
import { definedTermsFromTurtle } from '@_linked/core/ontology/hierarchy';
import { checkShapeHierarchy } from '@_linked/core/shapes/checkShapeHierarchy';
import { getRegisteredOntologies, suggestedPrefixes } from '@_linked/core/utils/Package';
import { getAllNodeShapes, getTargetClassId } from '@_linked/core/utils/ShapeClass';
import * as safety from '../src/ontologies/safety.js';
import '../src/ontologies/index.js';
import '../src/shapes/index.js';
import { packageName } from '../src/package.js';

const NAMESPACE = 'https://linked.cm/ont/safety/';
const registration = getRegisteredOntologies().find((entry) => entry.packageName === packageName);
const termIris = Object.values(safety)
  .filter((v): v is { id: string } => !!v && typeof (v as { id?: unknown }).id === 'string')
  .map((v) => v.id)
  .filter((iri) => iri.startsWith(NAMESPACE));

describe('safety ontology', () => {
  it('mints terms under https://linked.cm/ont/safety/', () => {
    expect(registration?.namespace).toBe(NAMESPACE);
    expect(safety.ContentMute.id).toBe(`${NAMESPACE}ContentMute`);
    expect(safety.mutedLabel.id).toBe(`${NAMESPACE}mutedLabel`);
  });

  it('exports only terms from the terms module', () => {
    expect(Object.keys(safety).length).toBe(31);
    expect(termIris.length).toBe(31);
  });

  it('suggests its prefix and registers none', () => {
    expect(Prefix.getPrefix(NAMESPACE)).toBeUndefined();
    expect(suggestedPrefixes().filter((entry) => entry.packageName === packageName)).toEqual([
      { packageName, name: 'safety', namespace: NAMESPACE, prefix: 'safety' },
    ]);
  });

  it('defines every exported term and every class a shape targets in its Turtle data', async () => {
    const defined = await definedTermsFromTurtle((await registration!.load!()) as string[]);
    const targets = [...getAllNodeShapes().values()]
      .map((shape) => getTargetClassId(shape))
      .filter((iri): iri is string => !!iri && iri.startsWith(NAMESPACE));
    expect(targets.length).toBeGreaterThan(0);
    expect([...termIris, ...targets].filter((iri) => !defined.has(iri))).toEqual([]);
  });

  it('passes the shape check', async () => {
    const findings = await checkShapeHierarchy({
      dependencies: { [packageName]: ['@_linked/core', '@_linked/xsd'] },
    });
    expect(
      findings
        .filter((f) => f.shape?.includes('/shape/safety/'))
        .map((f) => `${f.severity} ${f.kind}: ${f.message}`)
    ).toEqual([]);
  });
});

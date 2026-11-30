import assert from 'node:assert/strict';
import { orderProjects } from './projects.mjs';

const projects = [
  { id: 'unknown', createdAt: null, updatedAt: '2040-01-01T00:00:00Z' },
  { id: 'same-a', createdAt: '2030-06-01T08:00:00Z' },
  { id: 'same-b', createdAt: '2030-06-01T18:00:00Z' },
  { id: 'new', createdAt: '2030-06-02T10:00:00Z' }
];
const before = structuredClone(projects);
const ordered = orderProjects(projects);
assert.deepEqual(ordered.map(project => project.id), ['new', 'same-a', 'same-b', 'unknown']);
assert.deepEqual(ordered.map(project => project.number), [1, 2, 3, 4]);
assert.deepEqual(projects, before);
console.log('PASS optional project ordering; unknown dates and input preserved');

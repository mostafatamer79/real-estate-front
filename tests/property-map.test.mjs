import test from 'node:test';
import assert from 'node:assert/strict';
import { propertyMapCoordinates } from '../lib/property-map.ts';
test('map reads explicit coordinates without inventing locations for short links', () => {
  assert.deepEqual(propertyMapCoordinates('https://maps.google.com/?q=24.7,46.6'), {latitude:24.7,longitude:46.6});
  assert.deepEqual(propertyMapCoordinates('https://www.google.com/maps/@24.7,46.6,15z'), {latitude:24.7,longitude:46.6});
  for (const input of ['https://maps.app.goo.gl/abcd', 'javascript:alert(1)', '91,42', '24,181', '', 'NaN,4']) assert.equal(propertyMapCoordinates(input), null);
});
test('Google Maps place coordinates take precedence over the camera position', () => {
  assert.deepEqual(propertyMapCoordinates('https://www.google.com/maps/place/Villa/@24.8,46.8,14z/data=!4m2!3d24.7136!4d46.6753'), {latitude:24.7136,longitude:46.6753});
});

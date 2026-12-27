export function propertyMapCoordinates(value?: string): { latitude: number; longitude: number } | null {
  if (!value) return null;
  let candidate = value.trim();
  try {
    const url = new URL(candidate);
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    candidate = url.searchParams.get('q') || url.searchParams.get('query') || url.searchParams.get('ll') || decodeURIComponent(url.pathname);
  } catch {
    if (!/^-?\d+(?:\.\d+)?,\s*-?\d+(?:\.\d+)?$/.test(candidate)) return null;
  }
  // A place pin is more precise than the @ coordinates of the map camera.
  const pair = candidate.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/)
    || candidate.match(/(?:^|@)(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
  if (!pair) return null;
  const latitude = Number(pair[1]), longitude = Number(pair[2]);
  return Number.isFinite(latitude) && Math.abs(latitude) <= 90 && Number.isFinite(longitude) && Math.abs(longitude) <= 180
    ? { latitude, longitude } : null;
}

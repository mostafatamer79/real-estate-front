const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const signInSource = fs.readFileSync(
  path.join(__dirname, '..', 'components', 'auth', 'SignIn.tsx'),
  'utf8',
);
const cssSource = fs.readFileSync(
  path.join(__dirname, '..', 'components', 'auth', 'sign-in.module.css'),
  'utf8',
);

test('SignIn passes AbortController signal to fetchWithTimeout', () => {
  assert.match(signInSource, /signal:\s*controller\.signal/);
  assert.match(signInSource, /pendingRequest\.current\?\.abort\(\)/);
});

test('SignIn does not log user identifier, sensitive payload, or credentials', () => {
  assert.doesNotMatch(signInSource, /console\.(log|error|warn)\([^)]*(payload|userIdentifier|phone|email|token)/i);
});

test('SignIn tablist provides keyboard ARIA, roving tabIndex and input preservation', () => {
  assert.match(signInSource, /role="tablist"/);
  assert.match(signInSource, /role="tab"/);
  assert.match(signInSource, /tabIndex=\{!isPhoneMode \? 0 : -1\}/);
  assert.match(signInSource, /tabIndex=\{isPhoneMode \? 0 : -1\}/);
  assert.match(signInSource, /handleTabKeyDown/);
  // User input preserved on mode toggle: phone/email not erased
  assert.doesNotMatch(signInSource, /setIsPhoneMode\([^)]*\);\s*(setPhone\(""\)|setEmail\(""\))/);
});

test('SignIn Back action handles direct entry by falling back to root', () => {
  assert.match(signInSource, /const handleBack =/);
  assert.match(signInSource, /router\.push\('\/'\)/);
});

test('SignIn Close action avoids protected login loops when redirecting', () => {
  assert.match(signInSource, /const handleClose =/);
  assert.match(signInSource, /safeReturnTo/);
  assert.match(signInSource, /publicLoginExit\(returnTo\)/);
});

test('Login and verification share a lightweight frame with support below the form', () => {
  const frame = fs.readFileSync(path.join(__dirname, '../components/auth/AuthFrame.tsx'), 'utf8');
  const otp = fs.readFileSync(path.join(__dirname, '../app/verify-otp/page.tsx'), 'utf8');
  for (const page of [signInSource, otp]) {
    assert.match(page, /<AuthFrame>/);
    assert.match(page, /<\/form>[\s\S]*href="\/customerservice"/);
    assert.doesNotMatch(page, /login-gateway-v1/);
    assert.doesNotMatch(page, /trusted by \d+|100% guarantee|\d+ sold|\d+ reviews/i);
  }
  assert.doesNotMatch(frame + cssSource, /LoginRippleBackground|unique-courtyard|three\b|<canvas/);
  assert.match(frame, /settings\.logoBlackUrl/);
  assert.match(cssSource, /auth-building\.svg/);
  assert.match(frame, /styles\.frameStage/);
});

test('Sign-in uses a centered single column on desktop and mobile and respects reduced motion', () => {
  assert.match(cssSource, /\.frameStage\s*\{[^}]*flex-direction: column/);
  assert.match(cssSource, /min-height:\s*44px/);
  assert.match(cssSource, /\.frameCard\s*\{[^}]*width: min\(100%, 390px\)[^}]*margin: 0 auto auto/);
  assert.match(cssSource, /prefers-reduced-motion/);
});

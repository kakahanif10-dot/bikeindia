import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAR_PRESETS,
  DEMO_VIDEOS,
  HERO_DEMO_PAIRS,
  MASTER_REALISM_PREFIX,
  MASTER_REALISM_SUFFIX,
  SHOWCASE_ITEMS,
  STRICT_NEGATIVE_PROMPT,
  STREET_WEATHER_HARLEY_PRESETS,
  TOOL_CARDS,
  UNIVERSE_CAROUSEL_PRESETS,
  buildFinalPrompt,
} from '../data/presets';
import {
  MAX_CLIP_SIZE_BYTES,
  buildVehiclePrompt,
  clampSliderPercent,
  collectWaveSpeedKeys,
  resolvePlanFromWhopEvent,
  sanitizeAllowedExtension,
  shouldRotateWaveSpeedKey,
  validateClipFile,
  validateSafeMediaUrl,
} from './studio';

test('CAR_PRESETS contains all 18 live-action presets across the 4 categories', () => {
  assert.equal(CAR_PRESETS.length, 18);
  assert.equal(
    CAR_PRESETS.filter((p) => p.category === 'Anime & Gaming Live-Action').length,
    6
  );
  assert.equal(
    CAR_PRESETS.filter((p) => p.category === 'Street Racing & Neon').length,
    5
  );
  assert.equal(
    CAR_PRESETS.filter((p) => p.category === 'Epic & Commercial').length,
    4
  );
  assert.equal(
    CAR_PRESETS.filter((p) => p.category === 'Harley & Cruiser Rides').length,
    3
  );
  assert.equal(UNIVERSE_CAROUSEL_PRESETS.length, 6);
  assert.equal(STREET_WEATHER_HARLEY_PRESETS.length, 12);
});

test('all 18 presets use fast-start direct MP4 URLs and valid fallback video URLs', () => {
  assert.equal(CAR_PRESETS.length, 18);
  assert.ok(
    CAR_PRESETS.every((p) => p.videoUrl.startsWith('/demos/fast/') && p.videoUrl.endsWith('.mp4'))
  );
  assert.ok(
    CAR_PRESETS.every(
      (p) => p.fallbackVideoUrl.startsWith('/demos/fast/') && p.fallbackVideoUrl.endsWith('.mp4')
    )
  );
});

test('includes the 3 required moving Harley-Davidson cruiser presets', () => {
  const ids = CAR_PRESETS.map((p) => p.id);
  assert.ok(ids.includes('harley-route66'));
  assert.ok(ids.includes('soa-coastal-fog'));
  assert.ok(ids.includes('ghost-rider-freeway'));
});

test('Sunset Beach and Snow Blizzard before/after video loops lead HERO_DEMO_PAIRS and SHOWCASE_ITEMS', () => {
  assert.equal(HERO_DEMO_PAIRS[0].beforeVideoUrl, DEMO_VIDEOS.sunsetBefore);
  assert.equal(HERO_DEMO_PAIRS[0].afterVideoUrl, DEMO_VIDEOS.sunsetAfter);
  assert.equal(HERO_DEMO_PAIRS[1].beforeVideoUrl, DEMO_VIDEOS.snowBefore);
  assert.equal(HERO_DEMO_PAIRS[1].afterVideoUrl, DEMO_VIDEOS.snowAfter);
  assert.equal(SHOWCASE_ITEMS[0].beforeVideoUrl, DEMO_VIDEOS.sunsetBefore);
  assert.equal(SHOWCASE_ITEMS[0].afterVideoUrl, DEMO_VIDEOS.sunsetAfter);
  assert.equal(SHOWCASE_ITEMS[1].beforeVideoUrl, DEMO_VIDEOS.snowBefore);
  assert.equal(SHOWCASE_ITEMS[1].afterVideoUrl, DEMO_VIDEOS.snowAfter);
});

test('TOOL_CARDS contains all 6 RideFX workflow cards with exact fast-start video loops', () => {
  assert.equal(TOOL_CARDS.length, 6);
  assert.deepEqual(
    TOOL_CARDS.map((t) => t.videoUrl),
    [
      DEMO_VIDEOS.sunsetAfter,
      DEMO_VIDEOS.policeChase,
      DEMO_VIDEOS.bikeAfter,
      DEMO_VIDEOS.snowAfter,
      DEMO_VIDEOS.lightingSunset,
      DEMO_VIDEOS.characterAfter,
    ]
  );
  assert.deepEqual(
    TOOL_CARDS.map((t) => Boolean(t.badge)),
    [false, true, false, true, true, false]
  );
});

test('MASTER_REALISM_PREFIX and STRICT_NEGATIVE_PROMPT lock both cars and moving motorcycles', () => {
  assert.match(MASTER_REALISM_PREFIX, /Harley-Davidson/i);
  assert.match(MASTER_REALISM_PREFIX, /chrome exhaust/i);
  assert.match(MASTER_REALISM_PREFIX, /saddlebags/i);
  assert.match(MASTER_REALISM_PREFIX, /cabriolet/i);
  assert.match(STRICT_NEGATIVE_PROMPT, /wheel morphing/i);
  assert.match(STRICT_NEGATIVE_PROMPT, /spoked rim distortion/i);
  assert.match(STRICT_NEGATIVE_PROMPT, /teal and orange/i);
});

test('buildFinalPrompt supports car and motorcycle V2V focus cleanly', () => {
  const moto = buildFinalPrompt('harley-route66', '9:16', 'motorcycle');
  assert.ok(moto.prompt.startsWith(MASTER_REALISM_PREFIX));
  assert.match(moto.prompt, /Route 66/);
  assert.match(moto.prompt, /V-twin engine/);
  assert.ok(moto.prompt.includes(MASTER_REALISM_SUFFIX));
  assert.match(moto.prompt, /9:16/);
  assert.equal(moto.negative_prompt, STRICT_NEGATIVE_PROMPT);

  const car = buildFinalPrompt('monaco-f1-marina', '16:9', 'car');
  assert.match(car.prompt, /convertible top/i);
  assert.match(car.prompt, /16:9/);
});

test('buildVehiclePrompt enforces candid smartphone realism prefix and suffix', () => {
  const prompt = buildVehiclePrompt(
    { name: 'Arctic Ice', scenePrompt: 'a thick crystal-clear frozen lake' },
    '16:9'
  );
  assert.ok(prompt.startsWith(MASTER_REALISM_PREFIX));
  assert.match(prompt, /smartphone/i);
  assert.match(prompt, /a thick crystal-clear frozen lake/);
  assert.match(prompt, /16:9/);
});

test('validateClipFile enforces .mp4/.mov/.webm and 50MB max size', () => {
  assert.equal(validateClipFile({ name: 'harley.mp4', size: 12 * 1024 * 1024 }).valid, true);
  assert.equal(validateClipFile({ name: 'cabrio.MOV', size: 5 * 1024 * 1024 }).valid, true);
  assert.equal(validateClipFile({ name: 'roll.webm', size: 2 * 1024 * 1024 }).valid, true);
  assert.equal(validateClipFile({ name: 'photo.jpg', size: 1024 }).valid, false);
  assert.equal(validateClipFile({ name: 'huge.mp4', size: MAX_CLIP_SIZE_BYTES + 1 }).valid, false);
  assert.equal(validateClipFile({ name: 'empty.mp4', size: 0 }).valid, false);
});

test('resolvePlanFromWhopEvent maps plan IDs and amounts to 5 or 25 credits', () => {
  const envPlans = { enthusiast: 'plan_ent_123', pro: 'plan_pro_456' };
  assert.deepEqual(resolvePlanFromWhopEvent('plan_ent_123', undefined, envPlans), {
    plan: 'enthusiast',
    credits: 5,
  });
  assert.deepEqual(resolvePlanFromWhopEvent('plan_pro_456', undefined, envPlans), {
    plan: 'pro',
    credits: 25,
  });
  assert.deepEqual(resolvePlanFromWhopEvent(undefined, 6900, envPlans), {
    plan: 'pro',
    credits: 25,
  });
  assert.deepEqual(resolvePlanFromWhopEvent(undefined, 1900, envPlans), {
    plan: 'enthusiast',
    credits: 5,
  });
  assert.equal(resolvePlanFromWhopEvent('unknown_plan', 500, envPlans), null);
});

test('collectWaveSpeedKeys orders keys 1..5 and strips empty or placeholder entries', () => {
  const keys = collectWaveSpeedKeys({
    WAVESPEED_API_KEY_1: 'ws_one',
    WAVESPEED_API_KEY_2: '',
    WAVESPEED_API_KEY_3: 'YOUR_KEY',
    WAVESPEED_API_KEY_4: 'ws_four',
    WAVESPEED_API_KEY_5: 'ws_five',
  });
  assert.deepEqual(keys, ['ws_one', 'ws_four', 'ws_five']);
});

test('shouldRotateWaveSpeedKey rotates on 401, 402, 403, 429, and insufficient balance/credit/quota text', () => {
  assert.equal(shouldRotateWaveSpeedKey(401, ''), true);
  assert.equal(shouldRotateWaveSpeedKey(402, ''), true);
  assert.equal(shouldRotateWaveSpeedKey(403, ''), true);
  assert.equal(shouldRotateWaveSpeedKey(429, 'rate limit exceeded'), true);
  assert.equal(shouldRotateWaveSpeedKey(400, 'Insufficient balance on account'), true);
  assert.equal(shouldRotateWaveSpeedKey(400, 'Quota exceeded'), true);
  assert.equal(shouldRotateWaveSpeedKey(400, 'invalid image dimensions'), false);
});

test('validateSafeMediaUrl allows https and confined media paths, blocks javascript/data schemes', () => {
  assert.equal(validateSafeMediaUrl('https://cdn.example.com/render.mp4').valid, true);
  assert.equal(validateSafeMediaUrl('/api/media/videos/abc-123.mp4').valid, true);
  assert.equal(validateSafeMediaUrl('javascript:alert(1)').valid, false);
  assert.equal(validateSafeMediaUrl('data:video/mp4;base64,AAAA').valid, false);
  assert.equal(validateSafeMediaUrl('/../../etc/passwd').valid, false);
});

test('sanitizeAllowedExtension enforces strict allowlist', () => {
  assert.equal(sanitizeAllowedExtension('my_civic.JPG', ['.jpg', '.jpeg', '.png']), '.jpg');
  assert.equal(sanitizeAllowedExtension('render.mp4', ['.mp4', '.webm']), '.mp4');
  assert.equal(sanitizeAllowedExtension('shell.php.exe', ['.mp4', '.webm']), null);
});

test('clampSliderPercent stays cleanly within [2, 98]', () => {
  assert.equal(clampSliderPercent(-20), 2);
  assert.equal(clampSliderPercent(140), 98);
  assert.equal(clampSliderPercent(45), 45);
});

import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import {stampApp} from './app-version.mjs';
import {assetHeaders, assetRedirects} from './hosting-assets.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const out = path.join(root, 'dist');
const target = process.env.STRONG_START_PREVIEW || 'dev';
if (!['dev','dev1','dev2'].includes(target)) throw new Error('Unknown test target');
if (target !== 'dev') process.env.STRONG_START_VARIANT = target;
const branch = process.env.WORKERS_CI_BRANCH || process.env.CF_PAGES_BRANCH;
if (branch && branch !== target) {
  throw new Error('This Cloudflare project deploys only the dev branch.');
}
mkdirSync(out, { recursive: true });
const {packageGuides}=await import('./check-exercise-guides.mjs');
packageGuides(out,{includeReview:target==='dev'});
await import('./check-pose-review.mjs');
await import('./test-pose-review-store.mjs');
await import('./test-pose-inventory.mjs');
await import('./test-pose-reconcile.mjs');
for (const file of ['index.html', 'privacy.html', 'terms.html', 'theme.css', 'appearance.js', 'policy.css', 'manifest.webmanifest', 'manifest.dev.webmanifest', '.nojekyll', 'icons', 'analytics.js', 'history-store.js', 'offline.js', 'sw.js']) {
  cpSync(path.join(root, file), path.join(out, file), { recursive: true });
}
const appearance=readFileSync(path.join(out,'appearance.js'),'utf8').replace("const BUILD_ENV = 'auto';","const BUILD_ENV = '"+(target==='dev2'?'demo':'dev')+"';");
writeFileSync(path.join(out,'appearance.js'),appearance);
// A test deployment cannot connect to production even if served at another URL.
if(!process.env.POSTHOG_DEV_PROJECT_TOKEN && process.loadEnvFile){try{process.loadEnvFile(path.join(root,'.env.analytics.local'));}catch{}}
const analytics={enabled:target==='dev',token:process.env.POSTHOG_DEV_PROJECT_TOKEN||'',host:process.env.POSTHOG_DEV_HOST||''};
if(analytics.token && (!/^phc_[A-Za-z0-9_-]+$/.test(analytics.token)||!['https://us.i.posthog.com','https://eu.i.posthog.com'].includes(analytics.host)))throw new Error('Invalid development PostHog destination');
const html = readFileSync(path.join(out, 'index.html'), 'utf8')
  .replace(/const USAGE_CONFIG = [^;]+;/,()=> 'const USAGE_CONFIG = '+JSON.stringify(analytics)+';')
  .replace('const DEV2_DEMO_BUILD = false;', `const DEV2_DEMO_BUILD = ${target === 'dev2'};`)
  .replace(/const IS_PRODUCTION = [\s\S]*?;\r?\n/, 'const IS_PRODUCTION = false;\n')
  .replaceAll('https://aybtxqsneywuqxzjwoek.supabase.co', 'https://gvyfgqhgqnfmtoytqpeo.supabase.co')
  .replaceAll('sb_publishable_swpSGJwzyT_AvE_UR5XGLw_mLNhGdsl', 'sb_publishable_zODycrXJ-6wKpZiAR9qEHg_IP95lM49');
if (!html.includes('const IS_PRODUCTION = false;') || html.includes('aybtxqsneywuqxzjwoek')) {
  throw new Error('Development database isolation check failed.');
}
// Dev-only setup practice: its own Home Screen app that always opens with ?practice.
{const m=JSON.parse(readFileSync(path.join(out,'manifest.dev.webmanifest'),'utf8'));Object.assign(m,{name:'Strong Start Setup Practice',short_name:'SS Practice',id:'./practice/',start_url:'./practice/',background_color:'#1f4e5f',theme_color:'#1f4e5f'});writeFileSync(path.join(out,'manifest.practice.webmanifest'),JSON.stringify(m,null,2)+'\n');}
const stamped=stampApp(html,readFileSync(path.join(out,'sw.js'),'utf8'),root);
if(target !== 'dev'){
  stamped.html=stamped.html.replace('Strong Start \u00b7 Testing','Strong Start \u00b7 '+target.toUpperCase()).replace('TESTING \u00b7 Separate test accounts and data',target.toUpperCase()+' \u00b7 Shared test data');
  const manifest=JSON.parse(readFileSync(path.join(out,'manifest.dev.webmanifest'),'utf8'));
  manifest.name='Strong Start '+target.toUpperCase(); manifest.short_name='SS '+target.toUpperCase();
  writeFileSync(path.join(out,'manifest.dev.webmanifest'),JSON.stringify(manifest,null,2)+'\n');
}
writeFileSync(path.join(out, 'index.html'), stamped.html);
// Dev-only setup practice also lives at /practice/ so a Home Screen icon added there always reopens practice.
if(target==='dev'){mkdirSync(path.join(out,'practice'),{recursive:true});if(!/<head>/.test(stamped.html))throw new Error('No <head> for practice page');// iOS reads the Home Screen name and start page from the HTML as served, so set them here, not only in script.
const ph=stamped.html.replace('<head>','<head>\n<base href="../">').replace('<link rel="manifest" href="manifest.webmanifest">','<link rel="manifest" href="manifest.practice.webmanifest">').replace('<meta name="apple-mobile-web-app-title" content="Strong Start">','<meta name="apple-mobile-web-app-title" content="SS Practice">').replace('<meta name="application-name" content="Strong Start">','<meta name="application-name" content="SS Practice">').replace('<title>Strong Start</title>','<title>SS Practice</title>');
if(!ph.includes('manifest.practice.webmanifest')||!ph.includes('content="SS Practice"'))throw new Error('Practice page Home Screen tags missing');
writeFileSync(path.join(out,'practice','index.html'),ph);}
writeFileSync(path.join(out,'sw.js'),stamped.sw);
writeFileSync(path.join(out,'version.json'),JSON.stringify({...stamped.metadata,environment:'development'},null,2)+'\n');
writeFileSync(path.join(out, '_headers'), assetHeaders.replace('/*\n', '/*\n  X-Robots-Tag: noindex, nofollow\n'));
writeFileSync(path.join(out, '_redirects'), assetRedirects + (target==='dev'?'/practice /practice/ 301\n/practice/ /practice/index.html 200\n':'') + (target==='dev'?'/exercise-guides/pose-review/ /exercise-guides/pose-review/index.html 200\n':''));
writeFileSync(path.join(out, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
console.log('Built isolated development site in dist/');
await import('./check-environments.mjs');
await import('./test-appearance.mjs');
await import('./test-app-version.mjs');
await import('./test-persistence.mjs');
await import('./test-workout-demos.mjs');
await import('./test-offline.mjs');

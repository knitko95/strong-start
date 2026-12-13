// Synthetic local profile, ephemeral Chrome, no sign-in, API calls or external assets.
// node scripts/test-draft-identity.cjs [--source | https://dev.strongstart.app/]
// Default is the isolated dist build. CHROME_PATH overrides the browser executable.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const arg = process.argv[2];
const hosted = !!arg && arg !== '--source';
const origin = hosted ? new URL(arg).origin : 'http://127.0.0.1:8731';
if (hosted) assert.equal(origin, 'https://dev.strongstart.app');
const root = path.resolve(__dirname, '..', arg === '--source' ? '.' : 'dist');
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

async function run() {
  const browser = await chromium.launch({ executablePath:process.env.CHROME_PATH || (fs.existsSync(chrome) ? chrome : undefined) });
  try {
    const page = await browser.newPage({ viewport:{width:320,height:640}, serviceWorkers:'block' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', route => {
      const request = route.request(), u = new URL(request.url());
      if (request.method() !== 'GET' || u.origin !== origin || u.pathname.startsWith('/api/')) {
        if (request.method() !== 'GET') errors.push('Attempted non-GET request');
        return route.fulfill({ status:200, body:'' });
      }
      if (hosted) return route.continue();
      const file = path.resolve(root, '.' + (u.pathname === '/' ? '/index.html' : u.pathname));
      return file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()
        ? route.fulfill({ path:file }) : route.fulfill({ status:404, body:'' });
    });
    const ready = async () => {
      await page.waitForFunction(() => typeof state === 'object' && state && document.querySelector("#app h1"));
      assert.ok(await page.evaluate(() => APP_ENV === 'development' && localOnly() && !AUTH.user && !sb));
      await page.evaluate(()=>{
        let seed=41729;
        Math.random=()=>((seed=(seed*16807)%2147483647)/2147483647);
      });
    };
    await page.addInitScript(()=>localStorage.setItem('dev_strongstart_local_only','1'));
    await page.goto(origin + '/');
    await ready();
    await page.evaluate(() => {
      closeModal();
      state = defaults();
      state.setup = null;
      state.onboarded = true;
      logs = [];
      ui.qsLater = true;
      Object.assign(state.settings, {goals:['muscle'],level:'regular',days:[1,3,5],split:'fb3',mins:45,sound:false,rest:{kind:'none',days:[]}});
      state.places = [{k:'gym',n:'Gym',eq:PLACE_TYPES.gym.eq.split(' ')}];
      state.curPlace = 'gym';
      newBlock();
      state.block.plan['legsA.2'] = state.block.orig['legsA.2'] = 'weighted-back-extension';
      state.block.plan['push.0'] = state.block.orig['push.0'] = 'machine-chest-press';
      state.custom = {fullA:{list:['legsA.2','push.0'],pairs:[]}};
      startWorkout('fullA');
      state.draft.sets['legsA.2'][0] = {w:'40',r:'7',done:true};
      finishWorkout();
      closeModal();
      ui.tab = 'settings';
      ui.settingsPage = 'pain';
      render();
    });
    await page.click('[data-action="setpain"][data-v="back"]');
    const partial = await page.evaluate(async () => {
      changeUnits('kg');
      save();
      await flushDevice();
      return [logs[0].id, logs[0].entries[0].plan, state.block.plan['legsA.2'], state.draft.startedSlots['legsA.2'].id];
    });
    assert.notEqual(partial[2], partial[3]);
    assert.equal(partial[3], 'weighted-back-extension');
    await page.reload();
    await ready();
    await page.click('[data-action="resume"]');
    await page.getByText('Weighted Back Extension', {exact:true}).first().waitFor();
    await page.click('[data-action="flimited"]');
    const result = await page.evaluate(async () => {
      const d = state.draft, active = dSlots().map(x => x.id);
      for (const slot of dSlots()) for (const r of d.sets[slot.pk]) Object.assign(r,{w:'12',r:'10',done:true});
      finishWorkout();
      await flushDevice();
      return {active, count:logs.length, log:logs[0]};
    });
    assert.equal(result.count, 1);
    assert.equal(result.log.id, partial[0]);
    assert.equal(result.log.status, 'complete');
    assert.equal(result.active.includes('weighted-back-extension'), false);
    const saved = result.log.entries.find(x => x.pk === 'legsA.2');
    assert.equal(saved.ex, 'weighted-back-extension');
    assert.equal(saved.plan, partial[1]);
    assert.equal(saved.swap, null);
    assert.deepEqual(saved.sets, [{w:18.1436948,r:7}]);
    assert.equal(result.log.units,'kg');

    const move = await page.evaluate(async () => {
      closeModal();
      state.moves = {push:mvFromLevel('push','1.6')};
      startWorkout('fullA');
      state.draft.sets['mv.push'][0] = {done:true,r:'6',w:''};
      finishWorkout();
      closeModal();
      mvAction('mvup', {dataset:{k:'push'}});
      resumePartial();
      const active = dSlots().find(s => s.pk === 'mv.push');
      for (const rows of Object.values(state.draft.sets)) for (const r of rows) Object.assign(r,{r:'6',done:true});
      finishWorkout();
      const completed = logs[0];
      await flushDevice();
      return [active.id,completed.entries.find(e => e.pk === 'mv.push').ex,bwStepId('push'),mvReps('push')];
    });
    assert.deepEqual(move,['wall-push-up','wall-push-up','counter-push-up',6]);

    const swap = await page.evaluate(async () => {
      closeModal();
      state.moves = {};
      startWorkout('fullA');
      ui.tab = 'workout';
      const d = state.draft, pk = 'push.0', original = dSlots().find(x => x.pk === pk).id;
      d.sets[pk][0] = {w:'10',r:'10',done:true};
      applyExerciseSwap(pk, 'alternating-heel-touch', false);
      const slot = dSlots().find(x => x.pk === pk), initial = target(slot).r;
      for (const rows of Object.values(d.sets)) for (const r of rows) if (!r.done) Object.assign(r,{r:String(initial),done:true});
      finishWorkout();
      const completed = logs[0];
      await flushDevice();
      return {initial, original, entries:completed.entries};
    });
    const original = swap.entries.find(e => e.pk === 'push.0~swap0' && e.ex === swap.original);
    assert.deepEqual(original.sets,[{w:10,r:10}]);
    const replacement = swap.entries.find(e => e.pk === 'push.0' && e.ex === 'alternating-heel-touch');
    assert.ok(replacement.plan.endsWith('×' + swap.initial + ' reps'));
    const legacy = await page.evaluate(async () => {
      closeModal();
      startWorkout('fullA');
      const d=state.draft, pk='push.0';
      d.sets[pk][0]={w:'20',r:'8',done:true};
      finishWorkout();
      closeModal();
      delete d.startedSlots;
      delete d.placeName;
      delete state.block.plan[pk];
      state=migrate(JSON.parse(JSON.stringify(state)));
      resumePartial();
      const recovered=dSlots().find(s=>s.pk===pk);
      await flushDevice();
      return [recovered.id,state.draft.sets[pk][0].w];
    });
    assert.deepEqual(legacy,['machine-chest-press','20']);
    assert.deepEqual(errors, []);
    console.log('PASS draft identity, partial resume, limitations, units, move-up, mid-exercise swap and original target');
  } finally { await browser.close(); }
}
run().catch(e => {console.error(e); process.exitCode=1;});

/* Budget Sample App — app.js
   A small-but-real demo (CRUD + basic calculations + localStorage).
   Designed to prove that separate files can run from a folder / iframe.
*/
(() => {
  'use strict';

  const STORAGE_KEY = 'hunt_budget_sample_v1';

  // ---------- Utilities ----------
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function clamp(n, min, max){ return Math.max(min, Math.min(max, n)); }

  function moneyToNumber(v){
    if (v == null) return 0;
    const s = String(v).trim().replace(/[^0-9\-\.]/g,'');
    const n = Number(s);
    return Number.isFinite(n) ? n : 0;
  }

  function numberToMoney(n){
    const v = Number(n || 0);
    const sign = v < 0 ? '-' : '';
    const abs = Math.abs(v);
    return sign + '$' + abs.toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function numberToMoney0(n){
    const v = Number(n || 0);
    const sign = v < 0 ? '-' : '';
    const abs = Math.abs(v);
    return sign + '$' + abs.toLocaleString('en-AU', { maximumFractionDigits: 0 });
  }

  function isoToday(){
    const d = new Date();
    d.setHours(0,0,0,0);
    const z = new Date(d.getTime() - d.getTimezoneOffset()*60000);
    return z.toISOString().slice(0,10);
  }

  function addDaysISO(iso, days){
    const [y,m,d] = iso.split('-').map(Number);
    const dt = new Date(y, m-1, d);
    dt.setDate(dt.getDate() + days);
    const z = new Date(dt.getTime() - dt.getTimezoneOffset()*60000);
    return z.toISOString().slice(0,10);
  }

  function nextDueISO(freq, fromISO){
    const base = fromISO || isoToday();
    switch(freq){
      case 'Daily': return addDaysISO(base, 1);
      case 'Weekly': return addDaysISO(base, 7);
      case 'Fortnightly': return addDaysISO(base, 14);
      case 'Monthly': return addDaysISO(base, 30); // demo approximation
      case 'Yearly': return addDaysISO(base, 365);
      default: return addDaysISO(base, 7);
    }
  }

  function weeklyEquivalent(amount, freq){
    const a = Number(amount || 0);
    switch(freq){
      case 'Daily': return a * 7;
      case 'Weekly': return a;
      case 'Fortnightly': return a / 2;
      case 'Monthly': return a * 12 / 52;
      case 'Yearly': return a / 52;
      default: return a;
    }
  }

  function safeId(prefix){
    return prefix + '_' + Math.random().toString(16).slice(2) + '_' + Date.now().toString(16);
  }

  // ---------- Demo data ----------
  function demoState(){
    return {
      meta: {
        createdAt: new Date().toISOString(),
        currency: 'AUD'
      },
      accounts: {
        budgetCash: 1250.00
      },
      budgetItems: [
        { id: safeId('b'), name: 'Rent', amount: 480, freq: 'Weekly', nextDue: isoToday(), lastPaid: '', category: 'Bills' },
        { id: safeId('b'), name: 'Groceries', amount: 180, freq: 'Weekly', nextDue: isoToday(), lastPaid: '', category: 'Living' },
        { id: safeId('b'), name: 'Electricity', amount: 220, freq: 'Monthly', nextDue: addDaysISO(isoToday(), 10), lastPaid: '', category: 'Bills' },
        { id: safeId('b'), name: 'Phone', amount: 18, freq: 'Weekly', nextDue: addDaysISO(isoToday(), 3), lastPaid: '', category: 'Bills' },
      ],
      universe: [
        { id: safeId('u'), name: 'Unallocated', balance: 0, pct: 0 },
        { id: safeId('u'), name: 'Holiday', balance: 350, pct: 25 },
        { id: safeId('u'), name: 'New Laptop', balance: 200, pct: 15 },
        { id: safeId('u'), name: 'Grandkids', balance: 150, pct: 10 },
      ],
      savings: [
        { id: safeId('s'), name: 'Emergency Fund', balance: 4200 },
        { id: safeId('s'), name: 'Investments', balance: 7800 },
      ],
      loans: [
        { id: safeId('l'), name: 'Credit Card', balance: 650 },
        { id: safeId('l'), name: 'Car Loan', balance: 5200 },
      ],
      history: []
    };
  }

  // ---------- State ----------
  let state = null;

  function load(){
    try{
      const raw = localStorage.getItem(STORAGE_KEY);
      if(!raw) return null;
      const parsed = JSON.parse(raw);
      if(!parsed || typeof parsed !== 'object') return null;
      return parsed;
    }catch(_){
      return null;
    }
  }

  function save(){
    try{
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }catch(err){
      console.warn('Save failed', err);
      toast('Could not save (storage full / blocked).', true);
    }
  }

  function ensure(){
    state = load() || demoState();
    save();
  }

  // ---------- UI helpers ----------
  function setText(id, txt){
    const el = document.getElementById(id);
    if(el) el.textContent = txt;
  }

  function toast(msg, isWarn=false){
    // lightweight toast using the date pill
    const pill = $('#pill-date');
    if(!pill) return;
    const prev = pill.textContent;
    pill.textContent = msg;
    pill.style.background = isWarn ? '#fee2e2' : '';
    pill.style.color = isWarn ? '#7f1d1d' : '';
    setTimeout(() => {
      pill.textContent = prev;
      pill.style.background = '';
      pill.style.color = '';
    }, 1400);
  }

  function openModal(title, bodyEl, actions){
    $('#modal-title').textContent = title;
    const body = $('#modal-body');
    const act = $('#modal-actions');
    body.innerHTML = '';
    act.innerHTML = '';
    body.appendChild(bodyEl);
    actions.forEach(btn => act.appendChild(btn));
    $('#modal').classList.remove('hidden');
  }

  function closeModal(){
    $('#modal').classList.add('hidden');
  }

  function btn(label, cls, onClick){
    const b = document.createElement('button');
    b.className = 'btn ' + (cls || '');
    b.type = 'button';
    b.textContent = label;
    b.addEventListener('click', onClick);
    return b;
  }

  function inputRow(label, inputEl){
    const wrap = document.createElement('div');
    wrap.className = 'full';
    const l = document.createElement('label');
    l.textContent = label;
    const c = document.createElement('div');
    c.appendChild(inputEl);
    wrap.appendChild(l);
    wrap.appendChild(c);
    return wrap;
  }

  function buildForm(fields){
    const form = document.createElement('div');
    form.className = 'form';
    fields.forEach(f => form.appendChild(f));
    return form;
  }

  // ---------- Calculations ----------
  function universeTotal(){
    return state.universe.reduce((a,b)=>a + Number(b.balance||0), 0);
  }
  function savingsTotal(){
    return state.savings.reduce((a,b)=>a + Number(b.balance||0), 0);
  }
  function loansTotal(){
    return state.loans.reduce((a,b)=>a + Number(b.balance||0), 0);
  }
  function netWorth(){
    return Number(state.accounts.budgetCash||0) + universeTotal() + savingsTotal() - loansTotal();
  }
  function weeklyTotal(){
    return state.budgetItems.reduce((a,it)=>a + weeklyEquivalent(it.amount||0, it.freq), 0);
  }
  function dailyTotal(){
    return weeklyTotal() / 7;
  }
  function bufferWeeks(){
    const w = weeklyTotal();
    if(!w) return 0;
    return (netWorth() / w);
  }

  // ---------- Render ----------
  function renderSnapshot(){
    setText('pill-date', 'Today: ' + isoToday());
    setText('m-budget-cash', numberToMoney(state.accounts.budgetCash));
    setText('m-universe-total', numberToMoney(universeTotal()));
    setText('m-savings-total', numberToMoney(savingsTotal()));
    setText('m-loans-total', numberToMoney(loansTotal()));
    setText('m-networth', numberToMoney(netWorth()));
    setText('t-weekly', numberToMoney(weeklyTotal()));
    setText('t-daily', numberToMoney(dailyTotal()));
    setText('t-buffer', bufferWeeks().toFixed(1));
  }

  function renderBudget(){
    const tb = $('#budget-tbody');
    tb.innerHTML = '';
    const today = isoToday();

    state.budgetItems.forEach(it => {
      const tr = document.createElement('tr');

      const tdName = document.createElement('td');
      tdName.textContent = it.name;

      const tdAmt = document.createElement('td');
      tdAmt.className = 'num';
      tdAmt.textContent = numberToMoney(it.amount);

      const tdFreq = document.createElement('td');
      tdFreq.textContent = it.freq;

      const tdDue = document.createElement('td');
      tdDue.textContent = it.nextDue || '';

      const tdToday = document.createElement('td');
      tdToday.className = 'num';
      // shows amount if due today or overdue
      const due = it.nextDue ? it.nextDue <= today : false;
      tdToday.textContent = due ? numberToMoney(it.amount) : '—';

      const tdAct = document.createElement('td');
      tdAct.className = 'row gap';

      tdAct.appendChild(btn('Pay', 'btn-success', () => payBudgetItem(it.id)));
      tdAct.appendChild(btn('Edit', '', () => openBudgetEditor(it.id)));
      tdAct.appendChild(btn('Delete', 'btn-danger', () => deleteBudgetItem(it.id)));

      tr.appendChild(tdName);
      tr.appendChild(tdAmt);
      tr.appendChild(tdFreq);
      tr.appendChild(tdDue);
      tr.appendChild(tdToday);
      tr.appendChild(tdAct);

      tb.appendChild(tr);
    });
  }

  function renderUniverse(){
    const tb = $('#universe-tbody');
    tb.innerHTML = '';
    state.universe.forEach(it => {
      const tr = document.createElement('tr');

      const tdName = document.createElement('td');
      tdName.textContent = it.name;

      const tdBal = document.createElement('td');
      tdBal.className = 'num';
      tdBal.textContent = numberToMoney(it.balance);

      const tdPct = document.createElement('td');
      tdPct.className = 'num';
      tdPct.textContent = (Number(it.pct||0).toFixed(0) + '%');

      const tdAct = document.createElement('td');
      tdAct.className = 'row gap';
      tdAct.appendChild(btn('Edit', '', () => openUniverseEditor(it.id)));
      tdAct.appendChild(btn('Delete', 'btn-danger', () => deleteUniverseItem(it.id)));

      tr.appendChild(tdName);
      tr.appendChild(tdBal);
      tr.appendChild(tdPct);
      tr.appendChild(tdAct);

      tb.appendChild(tr);
    });
  }

  function renderSavings(){
    const tb = $('#savings-tbody');
    tb.innerHTML = '';
    state.savings.forEach(it => {
      const tr = document.createElement('tr');

      const tdName = document.createElement('td');
      tdName.textContent = it.name;

      const tdBal = document.createElement('td');
      tdBal.className = 'num';
      tdBal.textContent = numberToMoney(it.balance);

      const tdAct = document.createElement('td');
      tdAct.className = 'row gap';
      tdAct.appendChild(btn('Edit', '', () => openSimpleAccountEditor('savings', it.id)));
      tdAct.appendChild(btn('Delete', 'btn-danger', () => deleteSimpleAccount('savings', it.id)));

      tr.appendChild(tdName);
      tr.appendChild(tdBal);
      tr.appendChild(tdAct);

      tb.appendChild(tr);
    });
  }

  function renderLoans(){
    const tb = $('#loans-tbody');
    tb.innerHTML = '';
    state.loans.forEach(it => {
      const tr = document.createElement('tr');

      const tdName = document.createElement('td');
      tdName.textContent = it.name;

      const tdBal = document.createElement('td');
      tdBal.className = 'num';
      tdBal.textContent = numberToMoney(it.balance);

      const tdAct = document.createElement('td');
      tdAct.className = 'row gap';
      tdAct.appendChild(btn('Edit', '', () => openSimpleAccountEditor('loans', it.id)));
      tdAct.appendChild(btn('Delete', 'btn-danger', () => deleteSimpleAccount('loans', it.id)));

      tr.appendChild(tdName);
      tr.appendChild(tdBal);
      tr.appendChild(tdAct);

      tb.appendChild(tr);
    });
  }

  function renderAll(){
    renderSnapshot();
    renderBudget();
    renderUniverse();
    renderSavings();
    renderLoans();
  }

  // ---------- Budget actions ----------
  function payBudgetItem(id){
    const it = state.budgetItems.find(x => x.id === id);
    if(!it) return;

    const today = isoToday();
    const due = it.nextDue ? it.nextDue <= today : false;
    if(!due){
      toast('Not due today (demo).');
      return;
    }

    // Pay: subtract from budget cash, set lastPaid, move nextDue
    state.accounts.budgetCash = Number(state.accounts.budgetCash||0) - Number(it.amount||0);
    it.lastPaid = today;
    it.nextDue = nextDueISO(it.freq, today);

    save();
    renderAll();
    toast('Paid: ' + it.name);
  }

  function payAllWeekly(){
    const today = isoToday();
    const weeklies = state.budgetItems.filter(it => it.freq === 'Weekly' && (it.nextDue||'') <= today);
    if(!weeklies.length){
      toast('No weekly items due today.');
      return;
    }
    weeklies.forEach(it => {
      state.accounts.budgetCash = Number(state.accounts.budgetCash||0) - Number(it.amount||0);
      it.lastPaid = today;
      it.nextDue = nextDueISO(it.freq, today);
    });
    save();
    renderAll();
    toast('Paid all weekly (due).');
  }

  function deleteBudgetItem(id){
    const it = state.budgetItems.find(x => x.id === id);
    if(!it) return;
    if(!confirm('Delete "' + it.name + '" ?')) return;
    state.budgetItems = state.budgetItems.filter(x => x.id !== id);
    save();
    renderAll();
  }

  function openBudgetEditor(id){
    const existing = id ? state.budgetItems.find(x => x.id === id) : null;

    const name = document.createElement('input');
    name.value = existing ? existing.name : '';
    name.placeholder = 'Name';

    const amount = document.createElement('input');
    amount.className = 'num';
    amount.inputMode = 'decimal';
    amount.value = existing ? String(existing.amount) : '';
    amount.placeholder = '0';

    const freq = document.createElement('select');
    ['Daily','Weekly','Fortnightly','Monthly','Yearly'].forEach(v => {
      const o = document.createElement('option');
      o.value = v; o.textContent = v;
      if(existing && existing.freq === v) o.selected = true;
      freq.appendChild(o);
    });

    const nextDue = document.createElement('input');
    nextDue.type = 'date';
    nextDue.value = existing ? (existing.nextDue || isoToday()) : isoToday();

    const category = document.createElement('input');
    category.value = existing ? (existing.category || '') : '';
    category.placeholder = 'Category (optional)';

    const form = buildForm([
      inputRow('Name', name),
      inputRow('Amount', amount),
      inputRow('Frequency', freq),
      inputRow('Next due date', nextDue),
      inputRow('Category', category)
    ]);

    const saveBtn = btn('Save', 'btn-primary', () => {
      const nm = name.value.trim();
      if(!nm){ alert('Name is required'); return; }
      const amt = moneyToNumber(amount.value);
      const fr = freq.value;
      const due = nextDue.value || isoToday();

      if(existing){
        existing.name = nm;
        existing.amount = amt;
        existing.freq = fr;
        existing.nextDue = due;
        existing.category = category.value.trim();
      }else{
        state.budgetItems.unshift({
          id: safeId('b'),
          name: nm,
          amount: amt,
          freq: fr,
          nextDue: due,
          lastPaid: '',
          category: category.value.trim()
        });
      }

      save();
      renderAll();
      closeModal();
    });

    const cancelBtn = btn('Cancel', '', closeModal);

    openModal(existing ? 'Edit Budget Item' : 'Add Budget Item', form, [cancelBtn, saveBtn]);
  }

  // ---------- Universe actions ----------
  function findUnallocated(){
    let un = state.universe.find(x => String(x.name).toLowerCase() === 'unallocated');
    if(!un){
      un = { id: safeId('u'), name: 'Unallocated', balance: 0, pct: 0 };
      state.universe.unshift(un);
    }
    return un;
  }

  function validateUniversePercents(){
    // Keep as demo rule: sum of non-Unallocated pcts <= 100; we don't auto-normalize.
    const sum = state.universe
      .filter(x => String(x.name).toLowerCase() !== 'unallocated')
      .reduce((a,b)=>a + Number(b.pct||0), 0);
    return sum;
  }

  function deleteUniverseItem(id){
    const it = state.universe.find(x => x.id === id);
    if(!it) return;
    if(String(it.name).toLowerCase() === 'unallocated'){
      alert('Unallocated is protected in the demo.');
      return;
    }
    if(!confirm('Delete "' + it.name + '" ?')) return;
    state.universe = state.universe.filter(x => x.id !== id);
    save();
    renderAll();
  }

  function openUniverseEditor(id){
    const existing = id ? state.universe.find(x => x.id === id) : null;

    const name = document.createElement('input');
    name.value = existing ? existing.name : '';
    name.placeholder = 'Name';

    const balance = document.createElement('input');
    balance.className = 'num';
    balance.inputMode = 'decimal';
    balance.value = existing ? String(existing.balance) : '';
    balance.placeholder = '0';

    const pct = document.createElement('input');
    pct.className = 'num';
    pct.inputMode = 'decimal';
    pct.value = existing ? String(existing.pct) : '';
    pct.placeholder = '0';

    const form = buildForm([
      inputRow('Name', name),
      inputRow('Balance', balance),
      inputRow('Percent allocation (0–100)', pct),
    ]);

    const saveBtn = btn('Save', 'btn-primary', () => {
      const nm = name.value.trim();
      if(!nm){ alert('Name is required'); return; }
      const bal = moneyToNumber(balance.value);
      const pc = clamp(moneyToNumber(pct.value), 0, 100);

      if(existing){
        if(String(existing.name).toLowerCase() === 'unallocated' && nm.toLowerCase() !== 'unallocated'){
          alert('Unallocated is protected in the demo.');
          return;
        }
        existing.name = nm;
        existing.balance = bal;
        existing.pct = pc;
      }else{
        state.universe.push({ id: safeId('u'), name: nm, balance: bal, pct: pc });
      }

      const sum = validateUniversePercents();
      if(sum > 100){
        alert('Percent allocations exceed 100%. Please reduce the percentages.');
        return;
      }

      findUnallocated(); // ensure exists
      save();
      renderAll();
      closeModal();
    });

    const cancelBtn = btn('Cancel', '', closeModal);
    openModal(existing ? 'Edit Universe Bucket' : 'Add Universe Bucket', form, [cancelBtn, saveBtn]);
  }

  function depositUniverse(){
    const input = $('#universe-deposit');
    const amount = moneyToNumber(input.value);
    if(amount <= 0){
      toast('Enter a deposit amount.', true);
      return;
    }

    // take from budget cash
    if(Number(state.accounts.budgetCash||0) < amount){
      toast('Not enough Budget Cash (demo).', true);
      return;
    }

    const sumPct = validateUniversePercents();
    if(sumPct > 100){
      toast('Universe % total > 100%.', true);
      return;
    }

    const unallocated = findUnallocated();

    state.accounts.budgetCash = Number(state.accounts.budgetCash||0) - amount;

    let remaining = amount;
    state.universe.forEach(b => {
      if(String(b.name).toLowerCase() === 'unallocated') return;
      const p = Number(b.pct||0) / 100;
      const alloc = Math.round((amount * p) * 100) / 100;
      b.balance = Math.round((Number(b.balance||0) + alloc) * 100) / 100;
      remaining = Math.round((remaining - alloc) * 100) / 100;
    });

    unallocated.balance = Math.round((Number(unallocated.balance||0) + remaining) * 100) / 100;

    input.value = '';
    save();
    renderAll();
    toast('Deposited & allocated.');
  }

  // ---------- Simple accounts (Savings/Loans) ----------
  function openSimpleAccountEditor(kind, id){
    const list = state[kind];
    const existing = id ? list.find(x => x.id === id) : null;

    const name = document.createElement('input');
    name.value = existing ? existing.name : '';
    name.placeholder = 'Name';

    const balance = document.createElement('input');
    balance.className = 'num';
    balance.inputMode = 'decimal';
    balance.value = existing ? String(existing.balance) : '';
    balance.placeholder = '0';

    const form = buildForm([
      inputRow('Name', name),
      inputRow('Balance', balance),
    ]);

    const saveBtn = btn('Save', 'btn-primary', () => {
      const nm = name.value.trim();
      if(!nm){ alert('Name is required'); return; }
      const bal = moneyToNumber(balance.value);

      if(existing){
        existing.name = nm;
        existing.balance = bal;
      }else{
        list.push({ id: safeId(kind === 'savings' ? 's' : 'l'), name: nm, balance: bal });
      }
      save();
      renderAll();
      closeModal();
    });

    const cancelBtn = btn('Cancel', '', closeModal);

    const title = (existing ? 'Edit ' : 'Add ') + (kind === 'savings' ? 'Savings Account' : 'Liability');
    openModal(title, form, [cancelBtn, saveBtn]);
  }

  function deleteSimpleAccount(kind, id){
    const list = state[kind];
    const it = list.find(x => x.id === id);
    if(!it) return;
    if(!confirm('Delete "' + it.name + '" ?')) return;
    state[kind] = list.filter(x => x.id !== id);
    save();
    renderAll();
  }

  // ---------- Transfer overlay ----------
  function accountOptions(){
    const opts = [];
    opts.push({ key: 'budgetCash', label: 'Budget Cash' });
    opts.push({ key: 'universeTotal', label: 'Universe Total (all buckets)' });
    state.savings.forEach(s => opts.push({ key: 's:' + s.id, label: 'Savings: ' + s.name }));
    // note: loans are omitted in demo transfer to avoid confusion
    return opts;
  }

  function readAccountBalance(key){
    if(key === 'budgetCash') return Number(state.accounts.budgetCash||0);
    if(key === 'universeTotal') return universeTotal();
    if(key && key.startsWith('s:')){
      const id = key.slice(2);
      const s = state.savings.find(x => x.id === id);
      return s ? Number(s.balance||0) : 0;
    }
    return 0;
  }

  function addToAccount(key, delta){
    if(key === 'budgetCash'){
      state.accounts.budgetCash = Math.round((Number(state.accounts.budgetCash||0) + delta) * 100) / 100;
      return;
    }
    if(key === 'universeTotal'){
      // add to Unallocated for simplicity
      const un = findUnallocated();
      un.balance = Math.round((Number(un.balance||0) + delta) * 100) / 100;
      return;
    }
    if(key && key.startsWith('s:')){
      const id = key.slice(2);
      const s = state.savings.find(x => x.id === id);
      if(s) s.balance = Math.round((Number(s.balance||0) + delta) * 100) / 100;
      return;
    }
  }

  function openTransfer(){
    const overlay = $('#transfer-overlay');
    const from = $('#xf-from');
    const to = $('#xf-to');
    const amt = $('#xf-amount');
    const hint = $('#xf-hint');

    from.innerHTML = '';
    to.innerHTML = '';
    accountOptions().forEach(o => {
      const a = document.createElement('option');
      a.value = o.key;
      a.textContent = o.label;
      from.appendChild(a);

      const b = document.createElement('option');
      b.value = o.key;
      b.textContent = o.label;
      to.appendChild(b);
    });

    to.value = 'universeTotal';
    amt.value = '';
    hint.textContent = '';

    function refreshHint(){
      const fb = readAccountBalance(from.value);
      hint.textContent = 'Available in From: ' + numberToMoney(fb);
    }

    from.addEventListener('change', refreshHint, { once:false });
    refreshHint();

    overlay.classList.remove('hidden');
    overlay.setAttribute('aria-hidden', 'false');
  }

  function closeTransfer(){
    const overlay = $('#transfer-overlay');
    overlay.classList.add('hidden');
    overlay.setAttribute('aria-hidden', 'true');
  }

  function doTransfer(){
    const fromKey = $('#xf-from').value;
    const toKey = $('#xf-to').value;
    const amount = moneyToNumber($('#xf-amount').value);

    if(fromKey === toKey){
      toast('From and To must be different.', true);
      return;
    }
    if(amount <= 0){
      toast('Enter a transfer amount.', true);
      return;
    }

    const fromBal = readAccountBalance(fromKey);
    if(fromBal < amount){
      toast('Not enough funds in From.', true);
      return;
    }

    addToAccount(fromKey, -amount);
    addToAccount(toKey, +amount);

    save();
    renderAll();
    closeTransfer();
    toast('Transfer complete.');
  }

  // ---------- Export/Import ----------
  function download(filename, content, mime){
    const blob = new Blob([content], { type: mime || 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 500);
  }

  function exportJSON(){
    const filename = 'budget-sample-export-' + isoToday() + '.json';
    download(filename, JSON.stringify(state, null, 2), 'application/json');
  }

  async function importJSON(file){
    try{
      const text = await file.text();
      const parsed = JSON.parse(text);
      if(!parsed || typeof parsed !== 'object') throw new Error('Bad JSON');
      // minimal sanity checks
      if(!parsed.accounts || !parsed.budgetItems || !parsed.universe) throw new Error('Unexpected schema');
      state = parsed;
      save();
      renderAll();
      toast('Imported.');
    }catch(err){
      alert('Import failed: ' + err.message);
    }
  }

  // ---------- Bind ----------
  function bind(){
    $('#modal-close').addEventListener('click', closeModal);
    $('#modal').addEventListener('click', (e) => { if(e.target === $('#modal')) closeModal(); });

    $('#btn-add-budget').addEventListener('click', () => openBudgetEditor(null));
    $('#btn-pay-all-weekly').addEventListener('click', payAllWeekly);

    $('#btn-add-universe').addEventListener('click', () => openUniverseEditor(null));
    $('#btn-deposit-universe').addEventListener('click', depositUniverse);

    $('#btn-add-savings').addEventListener('click', () => openSimpleAccountEditor('savings', null));
    $('#btn-add-loan').addEventListener('click', () => openSimpleAccountEditor('loans', null));

    $('#btn-open-transfer').addEventListener('click', openTransfer);
    $('#transfer-close').addEventListener('click', closeTransfer);
    $('#xf-cancel').addEventListener('click', closeTransfer);
    $('#xf-do').addEventListener('click', doTransfer);
    $('#transfer-overlay').addEventListener('click', (e) => { if(e.target === $('#transfer-overlay')) closeTransfer(); });

    $('#btn-export').addEventListener('click', exportJSON);
    $('#file-import').addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      if(f) importJSON(f);
      e.target.value = '';
    });

    $('#btn-reset').addEventListener('click', () => {
      if(!confirm('Reset demo data? This overwrites the sample app storage.')) return;
      state = demoState();
      save();
      renderAll();
      toast('Reset complete.');
    });
  }

  // ---------- Boot ----------
  function boot(){
    ensure();
    bind();
    renderAll();
  }

  if(document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', boot, { once:true });
  }else{
    boot();
  }
})();

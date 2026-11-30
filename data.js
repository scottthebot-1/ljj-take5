/* Data layer: SharePoint (live) or local demo data. Same interface for both. */
(function () {
  const C = window.LJJ_CONFIG;
  const DEMO = !C.CLIENT_ID || new URLSearchParams(location.search).has("demo");

  /* ---------------- shared helpers ---------------- */
  const lower = s => (s || "").toLowerCase();
  const nowIso = () => new Date().toISOString();

  async function compressImage(file, maxSide = 1600, quality = 0.8) {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    cv.getContext("2d").drawImage(bmp, 0, 0, w, h);
    return await new Promise(r => cv.toBlob(r, "image/jpeg", quality));
  }
  const blobToDataUrl = b => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); });

  /* ---------------- offline outbox (IndexedDB) ---------------- */
  const idb = (() => {
    let dbp;
    const open = () => dbp || (dbp = new Promise((res, rej) => {
      const q = indexedDB.open("ljj-take5", 1);
      q.onupgradeneeded = () => q.result.createObjectStore("outbox", { keyPath: "key", autoIncrement: true });
      q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error);
    }));
    const tx = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => {
      const t = db.transaction("outbox", mode); const s = t.objectStore("outbox"); const out = fn(s);
      t.oncomplete = () => res(out && out.result !== undefined ? out.result : out); t.onerror = () => rej(t.error); }); };
    return {
      add: v => tx("readwrite", s => s.add(v)),
      all: () => tx("readonly", s => s.getAll()),
      del: k => tx("readwrite", s => s.delete(k))
    };
  })();

  /* ================= DEMO backend ================= */
  function demoBackend() {
    const KEY = "ljj-demo-v1";
    const seed = () => {
      const d = new Date();
      const ago = n => new Date(d - n * 864e5).toISOString();
      return {
        me: { email: "swilson@ljjltd.co.uk", name: "Scott Wilson" },
        roles: [
          { id: 1, Title: "Scott Wilson", Email: "swilson@ljjltd.co.uk", Role: "Admin", Status: "Approved", Company: "LJJ", ProjectIds: [1] },
          { id: 2, Title: "Dan Price", Email: "dprice@ljjltd.co.uk", RequestedRole: "Supervisor", Role: "", Status: "Pending", Company: "LJJ", Mobile: "07700 900123", ProjectIds: [1] },
          { id: 3, Title: "Amy Hart", Email: "ahart@ljjltd.co.uk", Role: "Project Manager", Status: "Approved", Company: "LJJ", ProjectIds: [1] }
        ],
        projects: [
          { id: 1, Title: "LOC – Les Ozouets Campus", ProjectCode: "LOC", SiteAddress: "Les Ozouets, St Peter Port, Guernsey", Client: "States of Guernsey", Active: true,
            PMs: ["swilson@ljjltd.co.uk", "ahart@ljjltd.co.uk"], Supervisors: ["dprice@ljjltd.co.uk"], ExtraNotifyEmails: "" },
          { id: 2, Title: "DS23 – Demo Site", ProjectCode: "DS23", SiteAddress: "Stockton-on-Tees", Client: "", Active: true, PMs: ["ahart@ljjltd.co.uk"], Supervisors: [], ExtraNotifyEmails: "" }
        ],
        cards: [
          { id: 101, Ref: "LOC-0101", CardType: "Hazard", ProjectId: 1, Category: "Working at height", Risk: "High", Location: "Level 2 riser 3", Description: "Edge protection missing around open riser.", ActionTaken: "Area coned off, supervisor told.", MadeSafe: "No", Company: "LJJ", Anonymous: false, Status: "Open", Source: "App", AuthorEmail: "swilson@ljjltd.co.uk", AuthorName: "Scott Wilson", Created: ago(1), photos: [], notes: [] },
          { id: 102, Ref: "LOC-0102", CardType: "Good practice", ProjectId: 1, Category: "Housekeeping", Risk: "", Location: "Plant room B", Description: "Excellent housekeeping by the pipework gang – walkways clear, offcuts binned.", ActionTaken: "", MadeSafe: "Not applicable", Company: "LJJ", Anonymous: false, Status: "Closed", Source: "App", AuthorEmail: "dprice@ljjltd.co.uk", AuthorName: "Dan Price", Created: ago(3), ClosedOn: ago(3), photos: [], notes: [] },
          { id: 103, Ref: "LOC-0103", CardType: "Near miss", ProjectId: 1, Category: "Lifting operations", Risk: "Medium", Location: "Loading bay", Description: "Load swung close to operative during MEWP offload.", ActionTaken: "Lift stopped, briefing held.", MadeSafe: "Yes", Company: "Main contractor", Anonymous: true, Status: "Forwarded", ForwardedTo: "site.manager@builder.co.uk", Source: "Public form", AuthorEmail: "", AuthorName: "Anonymous", Created: ago(6), photos: [], notes: [] },
          { id: 104, Ref: "LOC-0104", CardType: "Take 5", ProjectId: 1, Category: "Other", Risk: "Low", Location: "Level 1 corridor", Description: "Install containment along L1 corridor", ActionTaken: "Barriers up, MEWP checked", Take5Proceed: "Yes", Take5Steps: "Stop,Look,Assess,Control,Proceed", Status: "Closed", Source: "App", AuthorEmail: "swilson@ljjltd.co.uk", AuthorName: "Scott Wilson", Created: ago(2), ClosedOn: ago(2), photos: [], notes: [] }
        ],
        nextId: 200
      };
    };
    let db = JSON.parse(localStorage.getItem(KEY) || "null") || seed();
    const save = () => localStorage.setItem(KEY, JSON.stringify(db));
    save();
    const delay = v => new Promise(r => setTimeout(() => r(structuredClone(v)), 120));
    const proj = id => db.projects.find(p => p.id === id);
    const decorate = c => ({ ...c, ProjectTitle: (proj(c.ProjectId) || {}).Title || "", ProjectCode: (proj(c.ProjectId) || {}).ProjectCode || "" });

    return {
      demo: true,
      async signIn() { return db.me; },
      async signOut() { localStorage.removeItem(KEY); location.reload(); },
      me: () => db.me,
      async myRole() { return delay(db.roles.find(r => lower(r.Email) === lower(db.me.email)) || null); },
      async projects(all) { return delay(db.projects.filter(p => all || p.Active)); },
      async saveProject(p) {
        if (p.id) Object.assign(proj(p.id), p); else { p.id = db.nextId++; db.projects.push(p); }
        save(); return delay(p);
      },
      async cards(filter = {}) {
        let list = db.cards.map(decorate);
        if (filter.projectId) list = list.filter(c => c.ProjectId === filter.projectId);
        if (filter.mine) list = list.filter(c => lower(c.AuthorEmail) === lower(db.me.email));
        return delay(list.sort((a, b) => b.Created.localeCompare(a.Created)));
      },
      async card(id) { const c = db.cards.find(x => x.id === id); return c ? delay(decorate(c)) : null; },
      async createCard(c, files = []) {
        const id = db.nextId++;
        const p = proj(c.ProjectId);
        const photos = [];
        for (const f of files) photos.push(await blobToDataUrl(await compressImage(f, 1000, 0.7)));
        db.cards.push({ ...c, id, Ref: (p ? p.ProjectCode : "LJJ") + "-" + String(id).padStart(4, "0"),
          AuthorEmail: c.Anonymous ? "" : db.me.email, AuthorName: c.Anonymous ? "Anonymous" : db.me.name, Created: nowIso(), photos, notes: [] });
        save(); return delay({ id });
      },
      async updateCard(id, patch) { Object.assign(db.cards.find(x => x.id === id), patch); save(); return delay(true); },
      async addNote(id, text) { const c = db.cards.find(x => x.id === id); c.notes.push({ by: db.me.name, on: nowIso(), text }); save(); return delay(true); },
      async photos(card) { return card.photos || []; },
      async roles() { return delay(db.roles); },
      async requestAccess(r) { db.roles.push({ id: db.nextId++, Title: db.me.name, Email: db.me.email, Status: "Pending", ...r }); save(); return delay(true); },
      async updateRole(id, patch) { Object.assign(db.roles.find(r => r.id === id), patch); save(); return delay(true); },
      async addPersonToProject(projectId, email, asPM) {
        const p = proj(projectId); const k = asPM ? "PMs" : "Supervisors";
        if (!p[k].map(lower).includes(lower(email))) p[k].push(email); save(); return delay(true);
      },
      async resetDemo() { localStorage.removeItem(KEY); db = seed(); save(); }
    };
  }

  /* ================= SharePoint backend ================= */
  function spBackend() {
    const site = C.SP_HOST + C.SITE_PATH;
    const scopes = [C.SP_HOST + "/AllSites.Write"];
    const pca = new msal.PublicClientApplication({
      auth: { clientId: C.CLIENT_ID, authority: "https://login.microsoftonline.com/" + C.TENANT_ID, redirectUri: location.origin + "/" },
      cache: { cacheLocation: "localStorage" }
    });
    let account = null, ready = pca.initialize();

    async function token() {
      await ready;
      try { return (await pca.acquireTokenSilent({ scopes, account })).accessToken; }
      catch (e) { await pca.acquireTokenRedirect({ scopes, account }); throw e; }
    }
    async function sp(path, opt = {}) {
      const t = await token();
      const r = await fetch(site + "/_api/" + path, { ...opt, headers: {
        Authorization: "Bearer " + t, Accept: "application/json;odata=nometadata",
        ...(opt.body && !(opt.body instanceof Blob) ? { "Content-Type": "application/json;odata=nometadata" } : {}),
        ...(opt.headers || {}) } });
      if (!r.ok) throw new Error("SharePoint " + r.status + ": " + (await r.text()).slice(0, 200));
      return r.status === 204 ? null : r.headers.get("content-type")?.includes("json") ? r.json() : r.blob();
    }
    const L = n => "web/lists/getbytitle('" + encodeURIComponent(C.LISTS[n]) + "')";
    const MERGE = { method: "POST", headers: { "X-HTTP-Method": "MERGE", "IF-MATCH": "*" } };
    const userIdCache = {};
    async function userId(email) {
      const k = lower(email); if (userIdCache[k]) return userIdCache[k];
      const u = await sp("web/ensureuser", { method: "POST", body: JSON.stringify({ logonName: "i:0#.f|membership|" + k }) });
      return (userIdCache[k] = u.Id);
    }
    const mapProject = p => ({ id: p.Id, Title: p.Title, ProjectCode: p.ProjectCode, SiteAddress: p.SiteAddress, Client: p.Client, Active: p.Active,
      ExtraNotifyEmails: p.ExtraNotifyEmails || "",
      PMs: (p.ProjectManagers || []).map(u => u.Name ? u.Name.split("|").pop() : u.EMail),
      Supervisors: (p.Supervisors || []).map(u => u.Name ? u.Name.split("|").pop() : u.EMail) });
    const CARD_SEL = "Id,Title,CardType,Category,Risk,Location,Description,ActionTaken,MadeSafe,Company,Anonymous,Take5Steps,Take5Proceed,Status,ForwardedTo,ForwardedOn,BuilderResponse,BuilderRespondedOn,PMNotes,CloseOutNote,ClosedOn,Source,ReporterName,Created,Project/Id,Project/Title,Author/Title,Author/Name,ClosedBy/Title,AttachmentFiles";
    const mapCard = c => ({ id: c.Id, Ref: c.Title, CardType: c.CardType, Category: c.Category, Risk: c.Risk, Location: c.Location, Description: c.Description,
      ActionTaken: c.ActionTaken, MadeSafe: c.MadeSafe, Company: c.Company, Anonymous: c.Anonymous, Take5Steps: c.Take5Steps, Take5Proceed: c.Take5Proceed,
      Status: c.Status, ForwardedTo: c.ForwardedTo, ForwardedOn: c.ForwardedOn, BuilderResponse: c.BuilderResponse, PMNotes: c.PMNotes, CloseOutNote: c.CloseOutNote,
      ClosedOn: c.ClosedOn, ClosedByName: c.ClosedBy && c.ClosedBy.Title, Source: c.Source, Created: c.Created,
      ProjectId: c.Project && c.Project.Id, ProjectTitle: c.Project && c.Project.Title,
      AuthorEmail: c.Anonymous ? "" : (c.Author && c.Author.Name || "").split("|").pop(),
      AuthorName: c.Anonymous ? "Anonymous" : (c.ReporterName || (c.Author && c.Author.Title)),
      attachments: (c.AttachmentFiles || []).map(a => a.ServerRelativeUrl) });

    return {
      demo: false,
      async signIn() {
        await ready;
        const res = await pca.handleRedirectPromise();
        account = (res && res.account) || pca.getAllAccounts()[0];
        if (!account) { await pca.loginRedirect({ scopes }); return null; }
        return this.me();
      },
      async signOut() { await pca.logoutRedirect({ account }); },
      me: () => account ? { email: lower(account.username), name: account.name } : null,
      async myRole() {
        const e = lower(account.username).replace(/'/g, "''");
        const r = await sp(L("roles") + "/items?$select=Id,Title,Email,Role,RequestedRole,Status,Company,Mobile,Projects/Id&$expand=Projects&$filter=Email eq '" + e + "'");
        const x = r.value[0]; return x ? { id: x.Id, ...x, ProjectIds: (x.Projects || []).map(p => p.Id) } : null;
      },
      async projects(all) {
        const r = await sp(L("projects") + "/items?$top=500&$select=Id,Title,ProjectCode,SiteAddress,Client,Active,ExtraNotifyEmails,ProjectManagers/Name,ProjectManagers/EMail,Supervisors/Name,Supervisors/EMail&$expand=ProjectManagers,Supervisors" + (all ? "" : "&$filter=Active eq 1"));
        return r.value.map(mapProject);
      },
      async saveProject(p) {
        const body = { Title: p.Title, ProjectCode: p.ProjectCode, SiteAddress: p.SiteAddress, Client: p.Client, Active: !!p.Active, ExtraNotifyEmails: p.ExtraNotifyEmails,
          ProjectManagersId: await Promise.all((p.PMs || []).map(userId)), SupervisorsId: await Promise.all((p.Supervisors || []).map(userId)) };
        if (p.id) { await sp(L("projects") + "/items(" + p.id + ")", { ...MERGE, body: JSON.stringify(body) }); return p; }
        const r = await sp(L("projects") + "/items", { method: "POST", body: JSON.stringify(body) }); return { ...p, id: r.Id };
      },
      async cards(filter = {}) {
        const f = [];
        if (filter.projectId) f.push("Project/Id eq " + filter.projectId);
        if (filter.mine) f.push("Author/Id eq " + (await userId(account.username)));
        const r = await sp(L("cards") + "/items?$top=1000&$orderby=Created desc&$select=" + CARD_SEL + "&$expand=Project,Author,ClosedBy,AttachmentFiles" + (f.length ? "&$filter=" + f.join(" and ") : ""));
        return r.value.map(mapCard);
      },
      async card(id) { return mapCard(await sp(L("cards") + "/items(" + id + ")?$select=" + CARD_SEL + "&$expand=Project,Author,ClosedBy,AttachmentFiles")); },
      async createCard(c, files = []) {
        const body = { CardType: c.CardType, ProjectId: c.ProjectId, Category: c.Category, Risk: c.Risk || null, Location: c.Location, Description: c.Description,
          ActionTaken: c.ActionTaken, MadeSafe: c.MadeSafe || null, Company: c.Company, Anonymous: !!c.Anonymous, Take5Steps: c.Take5Steps, Take5Proceed: c.Take5Proceed || null,
          Status: c.Status, Source: "App", ReporterName: c.Anonymous ? "Anonymous" : null };
        const r = await sp(L("cards") + "/items", { method: "POST", body: JSON.stringify(body) });
        await sp(L("cards") + "/items(" + r.Id + ")", { ...MERGE, body: JSON.stringify({ Title: (c.ProjectCode || "LJJ") + "-" + String(r.Id).padStart(4, "0") }) });
        let i = 1;
        for (const f of files) {
          const blob = await compressImage(f);
          await sp(L("cards") + "/items(" + r.Id + ")/AttachmentFiles/add(FileName='photo-" + (i++) + "-" + Date.now() + ".jpg')", { method: "POST", body: blob });
        }
        return { id: r.Id };
      },
      async updateCard(id, patch) {
        const b = { ...patch };
        if (b.ClosedByEmail !== undefined) { b.ClosedById = b.ClosedByEmail ? await userId(b.ClosedByEmail) : null; delete b.ClosedByEmail; }
        await sp(L("cards") + "/items(" + id + ")", { ...MERGE, body: JSON.stringify(b) }); return true;
      },
      async addNote(id, text) {
        const c = await sp(L("cards") + "/items(" + id + ")?$select=PMNotes");
        const line = new Date().toLocaleString("en-GB") + " – " + account.name + ": " + text;
        await sp(L("cards") + "/items(" + id + ")", { ...MERGE, body: JSON.stringify({ PMNotes: (c.PMNotes ? c.PMNotes + "\n" : "") + line }) }); return true;
      },
      async photos(card) {
        const out = [];
        for (const u of card.attachments || []) {
          const b = await sp("web/GetFileByServerRelativePath(decodedurl='" + encodeURIComponent(u.replace(/'/g, "''")) + "')/$value");
          out.push(URL.createObjectURL(b));
        }
        return out;
      },
      async roles() {
        const r = await sp(L("roles") + "/items?$top=1000&$select=Id,Title,Email,Role,RequestedRole,Status,Company,Mobile,Projects/Id&$expand=Projects");
        return r.value.map(x => ({ id: x.Id, ...x, ProjectIds: (x.Projects || []).map(p => p.Id) }));
      },
      async requestAccess(r) {
        await sp(L("roles") + "/items", { method: "POST", body: JSON.stringify({ Title: account.name, Email: lower(account.username), RequestedRole: r.RequestedRole,
          Status: "Pending", Company: r.Company, Mobile: r.Mobile, ProjectsId: r.ProjectIds || [] }) }); return true;
      },
      async updateRole(id, patch) {
        const b = { ...patch }; if (b.ProjectIds) { b.ProjectsId = b.ProjectIds; delete b.ProjectIds; }
        if (b.Status === "Approved") { b.ApprovedById = await userId(account.username); b.ApprovedOn = nowIso(); }
        await sp(L("roles") + "/items(" + id + ")", { ...MERGE, body: JSON.stringify(b) }); return true;
      },
      async addPersonToProject(projectId, email, asPM) {
        const ps = await this.projects(true); const p = ps.find(x => x.id === projectId); if (!p) return;
        const k = asPM ? "PMs" : "Supervisors"; if (!p[k].map(lower).includes(lower(email))) p[k].push(email);
        await this.saveProject(p); return true;
      }
    };
  }

  const api = DEMO ? demoBackend() : spBackend();

  /* offline-aware report submit */
  api.submitCard = async function (card, files) {
    if (navigator.onLine) {
      try { return { ...(await api.createCard(card, files)), queued: false }; }
      catch (e) { if (navigator.onLine && !/Failed to fetch|NetworkError/i.test(e.message)) throw e; }
    }
    await idb.add({ card, files: files.map(f => ({ name: f.name, type: f.type, blob: f })) , at: nowIso() });
    return { queued: true };
  };
  api.outboxCount = async () => (await idb.all()).length;
  api.flushOutbox = async function () {
    if (!navigator.onLine) return 0;
    let sent = 0;
    for (const item of await idb.all()) {
      try { await api.createCard(item.card, item.files.map(f => new File([f.blob], f.name, { type: f.type }))); await idb.del(item.key); sent++; }
      catch (e) { console.warn("outbox", e); break; }
    }
    return sent;
  };

  window.LJJ_API = api;
})();

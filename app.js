/* LJJ Take 5 & Look Sharp – app screens */
(function () {
  const api = window.LJJ_API, C = window.LJJ_CONFIG;
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const lower = s => (s || "").toLowerCase();
  const fmtDate = d => d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
  const fmtDT = d => d ? new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";

  const TYPES = ["Hazard", "Near miss", "Unsafe act", "Good practice", "Environmental"];
  const TYPE_COL = { "Hazard": "#C62828", "Near miss": "#E08A00", "Unsafe act": "#AD1457", "Good practice": "#2E7D32", "Environmental": "#00796B", "Take 5": "#6E3CAA" };
  const CATS = ["Working at height", "Electrical", "Housekeeping", "PPE", "Manual handling", "Slips, trips & falls", "Fire & hot works", "Plant & vehicles", "Lifting operations", "Hazardous substances (COSHH)", "Access & egress", "Excavations & voids", "Welfare", "Behaviour & attitude", "Other"];
  const STEPS = [["Stop", "Stop and think before you start"], ["Look", "Walk the area. What has changed?"], ["Assess", "What could go wrong, and how badly?"], ["Control", "RAMS, permits, PPE and barriers in place"], ["Proceed", "Start only when it's safe. Keep watching."]];
  const ROLES = ["Operative", "Supervisor", "Project Manager", "Admin"];

  const S = { me: null, role: null, projects: [], myProjects: [] };
  const roleName = () => S.role && S.role.Status === "Approved" ? S.role.Role : "";
  const isAdmin = () => roleName() === "Admin";
  const isPM = () => isAdmin() || roleName() === "Project Manager";
  const isSup = () => isPM() || roleName() === "Supervisor";
  const canManage = card => isAdmin() || (isPM() && S.myProjects.some(p => p.id === card.ProjectId));

  function ask(title, label, value = "", opts = {}) {
    return new Promise(res => {
      const m = document.createElement("div"); m.className = "lightbox"; m.style.background = "#0008";
      m.innerHTML = `<div class="panel" style="width:min(92vw,520px)"><h2 style="margin:0 0 8px;font-size:1.15rem">${esc(title)}</h2>
        ${opts.confirmOnly ? `<p>${esc(label)}</p>` : `<label class="f" style="margin-top:4px">${esc(label)}</label>${opts.multi ? `<textarea id="askv">${esc(value)}</textarea>` : `<input type="${opts.type || "text"}" id="askv" value="${esc(value)}">`}`}
        <div class="row" style="margin-top:14px"><button class="btn" id="askc">Cancel</button><button class="btn primary" id="asko">${esc(opts.ok || "OK")}</button></div></div>`;
      document.body.appendChild(m);
      const v = m.querySelector("#askv"); if (v) v.focus();
      m.querySelector("#askc").onclick = () => { m.remove(); res(null); };
      m.querySelector("#asko").onclick = () => { const x = v ? v.value.trim() : true; if (v && !x && !opts.allowEmpty) return v.focus(); m.remove(); res(x); };
    });
  }
  function toast(msg, ms = 3200) { const t = document.createElement("div"); t.className = "toast"; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), ms); }
  const logo = () => `<div class="logo">${window.LJJ_LOGO ? `<img src="${window.LJJ_LOGO}" alt="LJJ Ltd">` : `<span class="mark">LJJ<small style="font-size:.6em">Ltd</small></span>`}</div>`;
  function page(title, body, opts = {}) {
    $("#app").innerHTML = `<header class="bar">${opts.back ? `<button class="back" aria-label="Back" onclick="history.back()">‹</button>` : ""}
      <h1>${esc(title)}${opts.sub ? `<span class="sub">${esc(opts.sub)}</span>` : ""}</h1>${logo()}</header>
      ${api.demo ? `<div style="background:#fff3c4;color:#5c4400;text-align:center;font-size:.8rem;padding:4px">DEMO MODE – sample data only <a href="#" id="resetDemo" style="color:#5c4400">reset</a></div>` : ""}
      <main>${body}</main>`;
    const r = $("#resetDemo"); if (r) r.onclick = async e => { e.preventDefault(); await api.resetDemo(); location.hash = "#/home"; route(); };
    window.scrollTo(0, 0);
  }
  const loading = t => page(t || "Loading", `<div class="spinner"></div>`);
  const go = h => { location.hash = h; };
  const projTitle = id => (S.projects.find(p => p.id === id) || {}).Title || "";
  const statusBadge = s => `<span class="badge b-${esc(s)}">${esc(s)}</span>`;

  async function refreshContext() {
    S.role = await api.myRole();
    S.projects = await api.projects(true);
    const me = lower(S.me.email);
    S.myProjects = isAdmin() ? S.projects : S.projects.filter(p => p.PMs.map(lower).includes(me) || p.Supervisors.map(lower).includes(me));
  }

  /* ---------------- HOME ---------------- */
  async function home() {
    const out = await api.outboxCount();
    let attn = "";
    if (isSup()) {
      const ids = S.myProjects.map(p => p.id);
      const all = (await api.cards()).filter(c => ids.includes(c.ProjectId));
      const high = all.filter(c => c.Risk === "High" && c.Status !== "Closed").length;
      const replied = all.filter(c => c.Status === "Builder responded").length;
      const open = all.filter(c => c.Status !== "Closed").length;
      attn = `<div class="section"><h2>Needs your attention</h2><div class="tiles">
        <div class="tile"><b>${open}</b><span>Open cards</span></div>
        <div class="tile"><b style="color:var(--red)">${high}</b><span>High risk open</span></div>
        <div class="tile"><b style="color:var(--blue)">${replied}</b><span>Builder replied</span></div></div></div>`;
    }
    page("LJJ Take 5 & Look Sharp", `
      <p class="hello">Hi ${esc(S.me.name)}${roleName() ? " · " + esc(roleName()) : ""}</p>
      ${out ? `<div class="banner">📶 ${out} report${out > 1 ? "s" : ""} waiting to send – they'll go automatically when you're back online.</div>` : ""}
      <div class="stack">
        <button class="btn dark big" onclick="location.hash='#/report'">Look Sharp report<small>Hazard, near miss, unsafe act or good practice</small></button>
        <button class="btn primary big" onclick="location.hash='#/take5'">Take 5<small>Five-step check before you start a task</small></button>
        <div class="grid2">
          <button class="btn" onclick="location.hash='#/mine'">My cards</button>
          ${isSup() || S.myProjects.length ? `<button class="btn" onclick="location.hash='#/projects'">Projects</button>` : `<span></span>`}
        </div>
        ${isAdmin() ? `<button class="btn" onclick="location.hash='#/admin'">Admin: users and access</button>` : ""}
      </div>${attn}
      <p class="center muted" style="margin-top:28px;font-size:.85rem">See it. Report it. Sort it.<br><a href="#" id="signout" style="color:var(--mute)">Sign out</a></p>`,
      { sub: "See it. Report it. Sort it." });
    $("#signout").onclick = e => { e.preventDefault(); api.signOut(); };
  }

  /* ---------------- REPORT ---------------- */
  function photoPicker(files) {
    const el = document.createElement("div"); el.className = "photos";
    const draw = () => {
      el.innerHTML = files.map((f, i) => `<div class="ph"><img src="${URL.createObjectURL(f)}" alt=""><button class="x" data-i="${i}" aria-label="Remove">×</button></div>`).join("") +
        (files.length < 5 ? `<label class="addphoto">📷<br>Add photo<input type="file" accept="image/*" capture="environment" multiple hidden></label>` : "");
      el.querySelectorAll(".x").forEach(b => b.onclick = () => { files.splice(+b.dataset.i, 1); draw(); });
      const inp = el.querySelector("input"); if (inp) inp.onchange = () => { for (const f of inp.files) if (files.length < 5) files.push(f); draw(); };
    };
    draw(); return el;
  }
  const projectOptions = (sel) => `<option value="">Choose project…</option>` + S.projects.filter(p => p.Active).map(p => `<option value="${p.id}" ${p.id === sel ? "selected" : ""}>${esc(p.Title)}</option>`).join("");

  function report() {
    const st = { type: "Hazard", files: [] };
    page("Look Sharp report", `
      <label class="f" style="margin-top:0">What are you reporting?</label>
      <div class="chips" id="types">${TYPES.map(t => `<button type="button" class="chip t-${t} ${t === st.type ? "on" : ""}" data-t="${t}">${t}</button>`).join("")}</div>
      <label class="f">Project <span class="req">*</span></label><select id="proj">${projectOptions(S.myProjects.length === 1 ? S.myProjects[0].id : null)}</select>
      <label class="f">Category <span class="req">*</span></label><select id="cat"><option value="">Choose…</option>${CATS.map(c => `<option>${c}</option>`).join("")}</select>
      <div id="riskWrap"><label class="f">How serious is it?</label><div class="chips" id="risk">${["Low", "Medium", "High"].map(r => `<button type="button" class="chip" data-r="${r}">${r}</button>`).join("")}</div></div>
      <label class="f">Where on site? <span class="req">*</span></label><input type="text" id="loc" placeholder="e.g. Level 2, riser 3">
      <label class="f">What did you see? <span class="req">*</span></label><textarea id="desc" placeholder="Describe what you saw"></textarea>
      <label class="f">Photos (up to 5)</label><div id="ph"></div>
      <label class="f">Action taken so far</label><textarea id="act" style="min-height:80px"></textarea>
      <div id="safeWrap"><label class="f">Has it been made safe?</label><select id="safe"><option value="">Choose…</option><option>Yes</option><option>No</option><option>Not applicable</option></select></div>
      <label class="f">Company involved</label><input type="text" id="co">
      <label class="toggle"><span class="switch"><input type="checkbox" id="anon"><span></span></span>Report anonymously</label>
      <button class="btn primary big" id="send" style="margin-top:24px">Send report</button>`, { back: true });
    $("#ph").appendChild(photoPicker(st.files));
    const setType = t => { st.type = t; document.querySelectorAll("#types .chip").forEach(b => b.classList.toggle("on", b.dataset.t === t));
      const gp = t === "Good practice"; $("#riskWrap").hidden = gp; $("#safeWrap").hidden = gp; };
    document.querySelectorAll("#types .chip").forEach(b => b.onclick = () => setType(b.dataset.t));
    document.querySelectorAll("#risk .chip").forEach(b => b.onclick = () => { st.risk = b.dataset.r; document.querySelectorAll("#risk .chip").forEach(x => x.classList.toggle("on", x === b)); });
    $("#send").onclick = async () => {
      const pid = +$("#proj").value, cat = $("#cat").value, loc = $("#loc").value.trim(), desc = $("#desc").value.trim();
      if (!pid || !cat || !loc || !desc) return toast("Please fill in project, category, where and what you saw.");
      const gp = st.type === "Good practice";
      const p = S.projects.find(x => x.id === pid);
      $("#send").disabled = true; $("#send").textContent = "Sending…";
      try {
        const r = await api.submitCard({ CardType: st.type, ProjectId: pid, ProjectCode: p && p.ProjectCode, Category: cat, Risk: gp ? "" : (st.risk || "Medium"), Location: loc, Description: desc,
          ActionTaken: $("#act").value.trim(), MadeSafe: gp ? "Not applicable" : $("#safe").value, Company: $("#co").value.trim(), Anonymous: $("#anon").checked,
          Status: gp ? "Closed" : "Open" }, st.files);
        toast(r.queued ? "No signal – saved on your phone and will send automatically." : "Thanks. Your card has gone to the project team.");
        go("#/home");
      } catch (e) { toast("Couldn't send: " + e.message, 6000); $("#send").disabled = false; $("#send").textContent = "Send report"; }
    };
  }

  /* ---------------- TAKE 5 ---------------- */
  function take5() {
    page("Take 5", `
      <p class="muted" style="margin-top:0">Tick each step before you start. If you can't tick them all, stop and speak to your supervisor.</p>
      ${STEPS.map(([n, h], i) => `<div class="step"><div class="n">${i + 1}</div><div class="t"><b>${n}</b><span>${h}</span></div>
        <label class="switch"><input type="checkbox" class="tg" data-s="${n}" aria-label="${n}"><span></span></label></div>`).join("")}
      <label class="f">Task you're about to start <span class="req">*</span></label><input type="text" id="task">
      <label class="f">Project <span class="req">*</span></label><select id="proj">${projectOptions(S.myProjects.length === 1 ? S.myProjects[0].id : null)}</select>
      <label class="f">Where on site? <span class="req">*</span></label><input type="text" id="loc">
      <label class="f">Hazards found and controls in place</label><textarea id="ctl" style="min-height:80px"></textarea>
      <label class="f">Is it safe to proceed? <span class="req">*</span></label>
      <div class="chips" id="go"><button type="button" class="chip" data-v="Yes">Yes – safe to start</button><button type="button" class="chip" data-v="No">No – stop the job</button></div>
      <label class="f">Company</label><input type="text" id="co">
      <button class="btn primary big" id="send" style="margin-top:24px">Submit Take 5</button>`, { back: true });
    let proceed = "";
    document.querySelectorAll("#go .chip").forEach(b => b.onclick = () => { proceed = b.dataset.v; document.querySelectorAll("#go .chip").forEach(x => x.classList.toggle("on", x === b)); });
    $("#send").onclick = async () => {
      const ticked = [...document.querySelectorAll(".tg")].filter(t => t.checked).map(t => t.dataset.s);
      const pid = +$("#proj").value, task = $("#task").value.trim(), loc = $("#loc").value.trim();
      if (!task || !pid || !loc || !proceed) return toast("Please fill in the task, project, where, and whether it's safe.");
      if (proceed === "Yes" && ticked.length < 5) return toast("Tick all five steps first. If you can't, choose No and stop the job.");
      const p = S.projects.find(x => x.id === pid);
      $("#send").disabled = true;
      try {
        const r = await api.submitCard({ CardType: "Take 5", ProjectId: pid, ProjectCode: p && p.ProjectCode, Category: "Other", Risk: proceed === "No" ? "High" : "Low",
          Location: loc, Description: task, ActionTaken: $("#ctl").value.trim(), Take5Proceed: proceed, Take5Steps: ticked.join(","), Company: $("#co").value.trim(),
          Status: proceed === "Yes" ? "Closed" : "Open" }, []);
        toast(r.queued ? "Saved offline – will send when you have signal." : proceed === "Yes" ? "Take 5 done. Work safe." : "Take 5 sent. Don't start – your supervisor has been told.");
        go("#/home");
      } catch (e) { toast("Couldn't send: " + e.message, 6000); $("#send").disabled = false; }
    };
  }

  /* ---------------- CARD LISTS ---------------- */
  const cardItem = c => `<div class="item" onclick="location.hash='#/card/${c.id}'"><div class="bar" style="background:${TYPE_COL[c.CardType] || "#999"}"></div>
    <div style="flex:1"><div class="meta">${esc(c.Ref || "")} · ${esc(c.CardType)} · ${fmtDate(c.Created)}</div><b>${esc(c.Description)}</b>
    <div class="meta">${esc(c.ProjectTitle || projTitle(c.ProjectId))} · ${esc(c.Location)}</div></div><div>${statusBadge(c.Status)}</div></div>`;

  async function mine() {
    loading("My cards");
    const list = await api.cards({ mine: true });
    page("My cards", list.length ? `<div class="list">${list.map(cardItem).join("")}</div>` : `<div class="empty">You haven't raised any cards yet.</div>`, { back: true });
  }

  /* ---------------- CARD DETAIL ---------------- */
  async function toDataUrl(src) { if (src.startsWith("data:")) return src; const b = await (await fetch(src)).blob(); return await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); }); }
  async function buildPdf(c, photos) {
    const { jsPDF } = window.jspdf; const d = new jsPDF({ unit: "mm", format: "a4" });
    d.setFillColor(110, 60, 170); d.rect(0, 0, 210, 28, "F");
    d.setTextColor(255); d.setFontSize(18); d.text("LJJ Look Sharp – " + (c.Ref || "Card"), 12, 13);
    d.setFontSize(11); d.text(c.CardType + " · " + (c.Risk ? c.Risk + " risk · " : "") + c.Status, 12, 21);
    d.setTextColor(30); let y = 38;
    const rows = [["Project", c.ProjectTitle || projTitle(c.ProjectId)], ["Location", c.Location], ["Category", c.Category], ["Raised", fmtDT(c.Created) + " by " + (c.AuthorName || "")],
      ["Company", c.Company], ["Made safe", c.MadeSafe], ["What was seen", c.Description], ["Action taken", c.ActionTaken], ["Notes", c.PMNotes], ["Close-out", c.CloseOutNote]];
    d.setFontSize(11);
    for (const [k, v] of rows) { if (!v) continue; d.setFont(undefined, "bold"); d.text(k, 12, y); d.setFont(undefined, "normal");
      const lines = d.splitTextToSize(String(v), 140); d.text(lines, 55, y); y += Math.max(7, lines.length * 5.5 + 2); if (y > 270) { d.addPage(); y = 20; } }
    let x = 12; y += 4;
    for (const p of photos) { try { const u = await toDataUrl(p); const props = d.getImageProperties(u); const w = 88, h = w * props.height / props.width;
        if (y + h > 285) { d.addPage(); y = 20; x = 12; } d.addImage(u, "JPEG", x, y, w, h); if (x > 12) { x = 12; y += h + 6; } else x = 110; } catch (e) { } }
    d.setFontSize(9); d.setTextColor(120); d.text("Generated by LJJ Take 5 & Look Sharp · " + new Date().toLocaleString("en-GB"), 12, 292);
    return d.output("blob");
  }

  async function cardView(id) {
    loading("Card");
    const c = await api.card(id); if (!c) return page("Card", `<div class="empty">Card not found.</div>`, { back: true });
    const photos = await api.photos(c);
    const manage = canManage(c);
    page(c.Ref || "Card", `
      <div class="typehead" style="background:${TYPE_COL[c.CardType] || "#666"}">${esc(c.CardType)}${c.Risk ? " · " + esc(c.Risk) + " risk" : ""} · ${esc(c.Status)}</div>
      <h2 style="margin:0 0 10px;font-size:1.25rem">${esc(c.Description)}</h2>
      ${photos.length ? `<div class="photos">${photos.map(p => `<div class="ph"><img src="${p}" alt="Photo"></div>`).join("")}</div>` : `<p class="muted">No photos</p>`}
      <div class="panel" style="margin-top:12px"><dl class="kv">
        <dt>Project</dt><dd>${esc(c.ProjectTitle || projTitle(c.ProjectId))}</dd><dt>Where</dt><dd>${esc(c.Location)}</dd>
        <dt>Category</dt><dd>${esc(c.Category)}</dd><dt>Made safe</dt><dd>${esc(c.MadeSafe || "–")}</dd>
        ${c.ActionTaken ? `<dt>Action</dt><dd>${esc(c.ActionTaken)}</dd>` : ""}${c.Company ? `<dt>Company</dt><dd>${esc(c.Company)}</dd>` : ""}
        ${c.CardType === "Take 5" ? `<dt>Steps</dt><dd>${esc(c.Take5Steps || "–")}</dd><dt>Proceed?</dt><dd>${esc(c.Take5Proceed)}</dd>` : ""}
        <dt>Raised</dt><dd>${fmtDT(c.Created)} by ${esc(c.AuthorName)}</dd>
        ${c.ForwardedTo ? `<dt>Forwarded</dt><dd>${esc(c.ForwardedTo)}</dd>` : ""}
        ${c.BuilderResponse ? `<dt>Builder</dt><dd>${esc(c.BuilderResponse)}</dd>` : ""}
        ${c.Status === "Closed" && c.CloseOutNote ? `<dt>Closed</dt><dd>${esc(c.CloseOutNote)} ${c.ClosedOn ? "(" + fmtDate(c.ClosedOn) + ")" : ""}</dd>` : ""}
      </dl>${c.PMNotes ? `<div class="section"><h2>Notes</h2><div class="note">${esc(c.PMNotes)}</div></div>` : ""}
      ${(c.notes || []).length ? `<div class="section"><h2>Notes</h2>${c.notes.map(n => `<div class="note"><b>${esc(n.by)}</b> ${fmtDT(n.on)}<br>${esc(n.text)}</div>`).join("<hr>")}</div>` : ""}</div>
      <div class="stack section">
        <div class="grid2"><button class="btn" id="pdf">Download PDF</button>${manage ? `<button class="btn" id="fwd">Forward to builder</button>` : "<span></span>"}</div>
        ${manage && c.Status !== "Closed" ? `<button class="btn primary" id="close">Close out card</button>` : ""}
        ${isAdmin() && c.Status === "Closed" ? `<button class="btn danger" id="reopen">Reopen card</button>` : ""}
        ${isSup() ? `<div class="row"><input type="text" id="note" placeholder="Add a note"><button class="btn small" id="addnote" style="flex:none">Add</button></div>` : ""}
      </div>`, { back: true });
    document.querySelectorAll(".photos img").forEach(i => i.onclick = () => { const l = document.createElement("div"); l.className = "lightbox"; l.innerHTML = `<img src="${i.src}">`; l.onclick = () => l.remove(); document.body.appendChild(l); });
    const fileName = (c.Ref || "card") + ".pdf";
    $("#pdf").onclick = async () => { const b = await buildPdf(c, photos); const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = fileName; a.click(); };
    if ($("#fwd")) $("#fwd").onclick = async () => {
      const to = await ask("Forward to builder", "Builder's email address", c.ForwardedTo || "", { type: "email", ok: "Create email" }); if (!to) return;
      const b = await buildPdf(c, photos); const file = new File([b], fileName, { type: "application/pdf" });
      const subject = `LJJ Look Sharp ${c.Ref || ""}: ${c.CardType} at ${c.Location}`;
      const text = `Hi,\n\nPlease see the attached LJJ Look Sharp card (${c.Ref}) raised on ${fmtDate(c.Created)} at ${c.Location}.\n\n${c.Description}\n\nPlease reply to this email to confirm the action taken so we can close it out.\n\nThanks,\n${S.me.name}`;
      try {
        if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: subject, text }); }
        else { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = fileName; a.click();
          location.href = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text + "\n\n(PDF downloaded – please attach " + fileName + ")")}`; }
        await api.updateCard(c.id, { Status: c.Status === "Closed" ? "Closed" : "Forwarded", ForwardedTo: to, ForwardedOn: new Date().toISOString() });
        toast("Marked as forwarded to " + to);
      } catch (e) { if (e.name !== "AbortError") toast("Couldn't share: " + e.message); }
    };
    if ($("#close")) $("#close").onclick = async () => {
      const note = await ask("Close out card", "What was done to close it out?", "", { multi: true, ok: "Close card" }); if (note === null) return;
      await api.updateCard(c.id, { Status: "Closed", CloseOutNote: note, ClosedOn: new Date().toISOString(), ClosedByEmail: S.me.email });
      toast("Card closed."); cardView(id);
    };
    if ($("#reopen")) $("#reopen").onclick = async () => { await api.updateCard(c.id, { Status: "Open", ClosedOn: null, ClosedByEmail: "" }); toast("Card reopened."); cardView(id); };
    if ($("#addnote")) $("#addnote").onclick = async () => { const t = $("#note").value.trim(); if (!t) return; await api.addNote(c.id, t); toast("Note added."); cardView(id); };
  }

  /* ---------------- PROJECTS ---------------- */
  function projects() {
    const list = S.myProjects;
    page("Projects", `<div class="list">${list.map(p => `<div class="item" onclick="location.hash='#/project/${p.id}'"><div class="bar" style="background:var(--p)"></div>
      <div style="flex:1"><b>${esc(p.Title)}</b><div class="meta">${esc(p.ProjectCode)} · ${esc(p.SiteAddress || "")}${p.Active ? "" : " · inactive"}</div></div></div>`).join("") || `<div class="empty">No projects yet.</div>`}</div>
      ${isPM() ? `<button class="btn primary" onclick="location.hash='#/project-edit/new'">+ New project</button>` : ""}`, { back: true });
  }

  async function projectDash(id, tab = "open") {
    loading("Project");
    const p = S.projects.find(x => x.id === id); if (!p) return page("Project", `<div class="empty">Project not found.</div>`, { back: true });
    const cards = await api.cards({ projectId: id });
    const open = cards.filter(c => c.Status !== "Closed"), closed = cards.filter(c => c.Status === "Closed");
    const gp = cards.filter(c => c.CardType === "Good practice").length, t5 = cards.filter(c => c.CardType === "Take 5").length;
    const closedT = closed.filter(c => c.ClosedOn), avg = closedT.length ? (closedT.reduce((s, c) => s + (new Date(c.ClosedOn) - new Date(c.Created)) / 864e5, 0) / closedT.length).toFixed(1) : "–";
    const byCat = {}; cards.filter(c => c.CardType !== "Take 5").forEach(c => byCat[c.Category] = (byCat[c.Category] || 0) + 1);
    const cats = Object.entries(byCat).sort((a, b) => b[1] - a[1]); const max = Math.max(1, ...cats.map(x => x[1]));
    const shown = tab === "open" ? open : tab === "closed" ? closed : cards;
    page(p.Title, `
      <div class="tiles"><div class="tile"><b>${cards.length}</b><span>Total cards</span></div><div class="tile"><b style="color:var(--red)">${open.length}</b><span>Open</span></div>
        <div class="tile"><b style="color:var(--green)">${closed.length}</b><span>Closed</span></div><div class="tile"><b>${gp}</b><span>Good practice</span></div>
        <div class="tile"><b>${t5}</b><span>Take 5s</span></div><div class="tile"><b>${avg}</b><span>Avg days to close</span></div></div>
      ${cats.length ? `<div class="section"><h2>By category</h2><div class="panel">${cats.map(([k, v]) => `<div class="barrow"><span class="lab">${esc(k)}</span><span class="track"><span class="fill" style="display:block;width:${v / max * 100}%"></span></span><b>${v}</b></div>`).join("")}</div></div>` : ""}
      <div class="tabs"><button data-t="open" class="${tab === "open" ? "on" : ""}">Open (${open.length})</button><button data-t="closed" class="${tab === "closed" ? "on" : ""}">Closed (${closed.length})</button><button data-t="all" class="${tab === "all" ? "on" : ""}">All</button></div>
      <div class="list">${shown.map(cardItem).join("") || `<div class="empty">Nothing here.</div>`}</div>
      ${isPM() ? `<button class="btn" onclick="location.hash='#/project-edit/${p.id}'">Edit project and team</button>` : ""}`, { back: true, sub: p.ProjectCode });
    document.querySelectorAll(".tabs button").forEach(b => b.onclick = () => projectDash(id, b.dataset.t));
  }

  function projectEdit(id) {
    if (!isPM()) return go("#/home");
    const p = id === "new" ? { Title: "", ProjectCode: "", SiteAddress: "", Client: "", Active: true, PMs: [S.me.email], Supervisors: [], ExtraNotifyEmails: "" } : structuredClone(S.projects.find(x => x.id === +id));
    page(id === "new" ? "New project" : "Edit project", `
      <label class="f" style="margin-top:0">Project name <span class="req">*</span></label><input type="text" id="t" value="${esc(p.Title)}">
      <label class="f">Project code <span class="req">*</span></label><input type="text" id="code" value="${esc(p.ProjectCode)}" placeholder="e.g. LOC">
      <label class="f">Site address</label><input type="text" id="addr" value="${esc(p.SiteAddress)}">
      <label class="f">Client / main contractor</label><input type="text" id="cl" value="${esc(p.Client)}">
      <label class="f">Project managers (emails, one per line)</label><textarea id="pms" style="min-height:80px">${esc(p.PMs.join("\n"))}</textarea>
      <label class="f">Supervisors (emails, one per line)</label><textarea id="sups" style="min-height:80px">${esc(p.Supervisors.join("\n"))}</textarea>
      <label class="f">Also notify (emails, one per line)</label><textarea id="extra" style="min-height:60px">${esc(p.ExtraNotifyEmails)}</textarea>
      ${isAdmin() ? `<label class="toggle"><span class="switch"><input type="checkbox" id="act" ${p.Active ? "checked" : ""}><span></span></span>Active</label>` : ""}
      <button class="btn primary big" id="save" style="margin-top:22px">Save project</button>`, { back: true });
    const lines = s => s.split(/[\n,;]+/).map(x => x.trim()).filter(Boolean);
    $("#save").onclick = async () => {
      p.Title = $("#t").value.trim(); p.ProjectCode = $("#code").value.trim().toUpperCase();
      if (!p.Title || !p.ProjectCode) return toast("Name and code are required.");
      Object.assign(p, { SiteAddress: $("#addr").value.trim(), Client: $("#cl").value.trim(), PMs: lines($("#pms").value), Supervisors: lines($("#sups").value), ExtraNotifyEmails: $("#extra").value.trim() });
      if ($("#act")) p.Active = $("#act").checked;
      $("#save").disabled = true;
      try { const r = await api.saveProject(p); await refreshContext(); toast("Project saved."); go("#/project/" + r.id); }
      catch (e) { toast("Couldn't save: " + e.message, 6000); $("#save").disabled = false; }
    };
  }

  /* ---------------- ADMIN ---------------- */
  async function admin(tab = "req") {
    if (!isAdmin()) return go("#/home");
    loading("Admin");
    const roles = await api.roles();
    const pending = roles.filter(r => r.Status === "Pending"), users = roles.filter(r => r.Status === "Approved");
    const pOpts = sel => `<option value="">No project</option>` + S.projects.map(p => `<option value="${p.id}" ${sel === p.id ? "selected" : ""}>${esc(p.Title)}</option>`).join("");
    const rOpts = sel => ROLES.map(r => `<option ${r === sel ? "selected" : ""}>${r}</option>`).join("");
    page("Users and access", `
      <div class="tabs"><button data-t="req" class="${tab === "req" ? "on" : ""}">Requests (${pending.length})</button><button data-t="users" class="${tab === "users" ? "on" : ""}">Users (${users.length})</button></div>
      ${tab === "req" ? (pending.map(r => `<div class="panel" style="margin-bottom:10px"><b>${esc(r.Title)}</b><div class="muted">${esc(r.Email)} · ${esc(r.Company || "")} ${r.Mobile ? "· " + esc(r.Mobile) : ""}</div>
          <div class="muted">Asked for: ${esc(r.RequestedRole || "–")}</div>
          <div class="row" style="margin-top:10px"><select data-role="${r.id}">${rOpts(r.RequestedRole || "Operative")}</select><select data-proj="${r.id}">${pOpts((r.ProjectIds || [])[0])}</select></div>
          <div class="row" style="margin-top:10px"><button class="btn primary small" data-approve="${r.id}">Approve</button><button class="btn danger small" data-reject="${r.id}">Reject</button></div></div>`).join("") || `<div class="empty">No requests waiting.</div>`)
      : users.map(r => `<div class="panel" style="margin-bottom:10px"><b>${esc(r.Title)}</b><div class="muted">${esc(r.Email)}</div>
          <div class="row" style="margin-top:10px"><select data-urole="${r.id}">${rOpts(r.Role)}</select><button class="btn small" data-save="${r.id}" style="flex:none">Save</button><button class="btn danger small" data-remove="${r.id}" style="flex:none">Remove</button></div></div>`).join("")}`, { back: true });
    document.querySelectorAll(".tabs button").forEach(b => b.onclick = () => admin(b.dataset.t));
    const admins = users.filter(u => u.Role === "Admin").length;
    document.querySelectorAll("[data-approve]").forEach(b => b.onclick = async () => {
      const id = +b.dataset.approve, r = roles.find(x => x.id === id), role = document.querySelector(`[data-role="${id}"]`).value, pid = +document.querySelector(`[data-proj="${id}"]`).value;
      await api.updateRole(id, { Status: "Approved", Role: role, ProjectIds: pid ? [pid] : [] });
      if (pid && (role === "Project Manager" || role === "Supervisor")) await api.addPersonToProject(pid, r.Email, role === "Project Manager");
      await refreshContext(); toast(r.Title + " approved as " + role); admin("req");
    });
    document.querySelectorAll("[data-reject]").forEach(b => b.onclick = async () => { await api.updateRole(+b.dataset.reject, { Status: "Rejected" }); toast("Request rejected."); admin("req"); });
    document.querySelectorAll("[data-save]").forEach(b => b.onclick = async () => {
      const id = +b.dataset.save, r = users.find(x => x.id === id), role = document.querySelector(`[data-urole="${id}"]`).value;
      if (r.Role === "Admin" && role !== "Admin" && admins < 2) return toast("You can't remove the last admin.");
      await api.updateRole(id, { Role: role }); await refreshContext(); toast("Role updated."); admin("users");
    });
    document.querySelectorAll("[data-remove]").forEach(b => b.onclick = async () => {
      const id = +b.dataset.remove, r = users.find(x => x.id === id);
      if (r.Role === "Admin" && admins < 2) return toast("You can't remove the last admin.");
      if (!(await ask("Remove access", "Remove access for " + r.Title + "? They will need to request access again.", "", { confirmOnly: true, ok: "Remove" }))) return;
      await api.updateRole(id, { Status: "Removed" }); toast("Access removed."); admin("users");
    });
  }

  /* ---------------- REQUEST / PENDING ---------------- */
  function requestAccess() {
    page("Request access", `
      <p style="margin-top:0">Welcome ${esc(S.me.name)}. Tell us a bit about you and an admin will approve your access.</p>
      <label class="f">Your role</label><div class="chips" id="rr">${ROLES.slice(0, 3).map((r, i) => `<button type="button" class="chip ${i === 0 ? "on" : ""}" data-r="${r}">${r}</button>`).join("")}</div>
      <label class="f">Company</label><input type="text" id="co" value="LJJ">
      <label class="f">Main project</label><select id="proj">${projectOptions(null)}</select>
      <label class="f">Mobile (optional)</label><input type="tel" id="mob">
      <button class="btn primary big" id="send" style="margin-top:22px">Send request</button>
      <p class="muted center" style="font-size:.85rem">You can still report hazards using the Look Sharp form while you wait.</p>`);
    let role = "Operative";
    document.querySelectorAll("#rr .chip").forEach(b => b.onclick = () => { role = b.dataset.r; document.querySelectorAll("#rr .chip").forEach(x => x.classList.toggle("on", x === b)); });
    $("#send").onclick = async () => { const pid = +$("#proj").value;
      await api.requestAccess({ RequestedRole: role, Company: $("#co").value.trim(), Mobile: $("#mob").value.trim(), ProjectIds: pid ? [pid] : [] });
      await refreshContext(); go("#/pending"); };
  }
  function pending() {
    page("Waiting for approval", `<div class="center" style="padding-top:30px"><div style="font-size:3rem">⏳</div>
      <p>Thanks ${esc(S.me.name)}. Your request is with an admin. You'll be able to use the app once it's approved.</p>
      <button class="btn primary" id="chk">Check again</button></div>`);
    $("#chk").onclick = async () => { await refreshContext(); route(); };
  }

  /* ---------------- ROUTER ---------------- */
  async function route() {
    const st = S.role ? S.role.Status : "None";
    const h = location.hash.replace(/^#\/?/, "") || "home";
    const [name, arg] = h.split("/");
    if (st === "None" || st === "Rejected" || st === "Removed") return name === "pending" ? pending() : requestAccess();
    if (st === "Pending") return pending();
    switch (name) {
      case "report": return report();
      case "take5": return take5();
      case "mine": return mine();
      case "card": return cardView(+arg);
      case "projects": return projects();
      case "project": return projectDash(+arg);
      case "project-edit": return projectEdit(arg);
      case "admin": return admin();
      default: return home();
    }
  }

  async function start() {
    loading("LJJ Take 5 & Look Sharp");
    try {
      S.me = await api.signIn(); if (!S.me) return;
      await refreshContext();
      window.addEventListener("hashchange", route);
      window.addEventListener("online", async () => { const n = await api.flushOutbox(); if (n) toast(n + " saved report" + (n > 1 ? "s" : "") + " sent."); });
      api.flushOutbox().then(n => n && toast(n + " saved report" + (n > 1 ? "s" : "") + " sent."));
      route();
    } catch (e) {
      page("Something went wrong", `<div class="panel"><p>${esc(e.message)}</p><button class="btn primary" onclick="location.reload()">Try again</button></div>`);
    }
  }
  start();
})();

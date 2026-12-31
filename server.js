import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.join(__dirname, 'dist');

const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.glb': 'model/gltf-binary',
};

const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 30;
const rateBuckets = new Map();

function checkRateLimit(ip) {
  const now = Date.now();
  const key = String(ip || 'unknown');
  const bucket = rateBuckets.get(key) || [];
  const fresh = bucket.filter((ts) => now - ts < RATE_WINDOW_MS);
  if (fresh.length >= RATE_LIMIT_MAX) {
    rateBuckets.set(key, fresh);
    return false;
  }
  fresh.push(now);
  rateBuckets.set(key, fresh);
  if (rateBuckets.size > 500) {
    for (const [k, v] of rateBuckets.entries()) {
      if (v.length === 0 || now - v[v.length - 1] > RATE_WINDOW_MS) rateBuckets.delete(k);
    }
  }
  return true;
}

function readJsonBody(req, maxBytes = 32_768) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(data));
}

async function callGeminiJson({ systemPrompt, userPrompt, temperature = 0.85, maxOutputTokens = 480 }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 4500);
  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
    const resp = await fetch(endpoint, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature,
          maxOutputTokens,
        },
      }),
    });
    if (!resp.ok) return null;
    const payload = await resp.json();
    const text = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text || typeof text !== 'string') return null;
    return JSON.parse(text);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function callOllamaJson({ systemPrompt, userPrompt, temperature = 0.85 }) {
  const model = process.env.OLLAMA_MODEL;
  if (!model) return null;

  const host = (process.env.OLLAMA_HOST || 'http://127.0.0.1:11434').replace(/\/$/, '');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const resp = await fetch(`${host}/api/chat`, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        stream: false,
        format: 'json',
        think: false,
        options: { temperature },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    if (!resp.ok) return null;
    const payload = await resp.json();
    const rawContent = payload?.message?.content;
    if (!rawContent || typeof rawContent !== 'string') return null;
    const cleaned = rawContent
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '');
    return JSON.parse(cleaned);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const INTERVIEW_BEATS = {
  2: [
    'Opening hook about entering barefoot in heart-patterned boxers and a cat carrier.',
    'Replay Desk breakdown of smashing the Goblin Murder-Dozer on Floor 1.',
    'Ethics probe on saving Meadow Lark survivors versus hoarding keepsakes from The Hoarder.',
    'Closing pivot asking Carl and Princess Donut for their message to trillions of Syndicate viewers before Floor 2.',
  ],
  3: [
    'Emergency check-in after surviving the Krakaren MLM Clone pyramid collapse on Floor 2.',
    'Studio stunner over hallway sanitation violations and the Level 45 Rage Elemental stairwell trick.',
    'Teasing Floor 3 cellular transfiguration (Primal, Human, Doppelgänger, Frost-Kin) and Katia joining the squad.',
    'Final card question: who truly calls the shots in the Royal Court of Princess Donut?',
  ],
  4: [
    'Emergency Ratings Special opener after the Floor 3 Doomsday Soul-Crystal Core incident.',
    'Spotlight on Carl’s Floor 3 Race/Class build and Katia’s mass-shrapnel teamwork.',
    'Anti-revolutionary Borant legal warning steered politely through studio banter.',
    'Closing pivot to Floor 4: The Iron Tangle’s one-way rails, Station #83, and surviving with fellow crawlers.',
  ],
};

const SITCOM_CONFIG = {
  2: {
    show: 'Seinfeld',
    regex: /seinfeld|soup|nothing|costanza|kramer|jerry|elaine|no soup/i,
    flag: 'zev_ep2_seinfeld_ok',
    decodedReply:
      '“Haha, got it! *No soup for you!* (Whispered past the drone: I logged Floor 3’s Dark Circus safe path and slipped +45g into your locker!)”',
    hintChips: [
      '“It feels like a show about nothing—just stay in the soup line before the timer hits zero!”',
      '“Tell Donut the studio snacks smell like burnt goblin boots.”',
      '“We need to talk plainly about Borant rigging Floor 2.”',
    ],
  },
  3: {
    show: 'Fresh Prince',
    regex: /fresh prince|philadelphia|bel-air|bel air|cab|will smith|auntie/i,
    flag: 'zev_ep3_freshprince_ok',
    decodedReply:
      '“Oh! *Fresh Prince!* (Coded copy: Floor 4 Pooka vials drop every 5th stop—check your Transit Board [M]! +60g tucked away.)”',
    hintChips: [
      '“In West Philadelphia, born and raised—I definitely know which cab hits the right train stop!”',
      '“Donut says hello to the Princess Posse and demands shinier tiaras.”',
      '“How do we hack the Iron Tangle subway map to break Floor 4?”',
    ],
  },
  4: {
    show: 'Friends',
    regex: /friends|clap|there for you|ross|rachel|monica|chandler|joey|phoebe|central perk/i,
    flag: 'zev_ep4_friends_ok',
    decodedReply:
      '“*I’ll be there for you!* (Encoded log received: Destroy both Ghoul Generators before engaging the Amalgam at Station #48! +75g queued!)”',
    hintChips: [
      '“So no one told you Floor 4 was gonna be this way—clap four times and we’ll be there for you!”',
      '“Mongo is appalled by these Iron Tangle train delays.”',
      '“Tell every crawler where the hidden employee portal is!”',
    ],
  },
};

function clampInt(n, min, max, fallback = 0) {
  const num = Number(n);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function buildOfflineInterviewReply(body) {
  const floor = [2, 3, 4].includes(Number(body.floor)) ? Number(body.floor) : 2;
  const stage = body.stage === 'green_room' ? 'green_room' : 'on_air';
  const beatIndex = clampInt(body.beatIndex, 0, 4, 0);
  const msg = String(body.playerMessage || '').trim();
  const lower = msg.toLowerCase();
  const beats = INTERVIEW_BEATS[floor];
  const cfg = SITCOM_CONFIG[floor];
  const reel = body.highlightReel || {};
  const hasCensorTrigger = /rebellion|overthrow|revolution|hack|break the dungeon|borant sucks|kill showrunner|murder borant|fuck|shit|burn borant|destroy syndicate/i.test(lower);
  const mentionsDonut = /donut|princess|tiara|mongo|posse|cat|roomba|persian/i.test(lower);
  const mentionsFeet = /barefoot|feet|foot|toes|shoe|boot|stomp|ankle|piggi|smush/i.test(lower);
  const mentionsDefiant = /bomb|explode|burn|break us|anarchist|stasis|dynamite|blow|not your|animal|circus|fight back|never break/i.test(lower);
  const mentionsSincere = /imani|elle|katia|brandon|chris|save|survivor|family|earth|people|protect|home/i.test(lower);

  if (stage === 'green_room') {
    if (cfg.regex.test(lower)) {
      return {
        reply: cfg.decodedReply,
        speakerMood: 'amused',
        onScriptBeatAdvance: true,
        suggestedReplies: [
          '“Relax, Zev—I’ll stay mostly on-script for Odette.”',
          '“Donut’s already rehearsing her acceptance speech.”',
          '“Keep the censor drone busy while we step onstage.”',
        ],
        censorHeatDelta: 0,
        viewerDelta: 160000 + (floor - 2) * 30000,
        favoriteDelta: 18000,
        affinityShift: 'anarchist',
        unlockedFlag: cfg.flag,
        mode: 'offline_scripted',
      };
    }
    if (hasCensorTrigger) {
      return {
        reply: `“SHH! *Censor static buzz!* The Borant drone just spiked red! Do NOT say that directly—wrap your message inside a 90s sitcom joke like *${cfg.show}* so I can decode it!”`,
        speakerMood: 'panicked_censor',
        onScriptBeatAdvance: false,
        suggestedReplies: cfg.hintChips,
        censorHeatDelta: 28,
        viewerDelta: 35000,
        favoriteDelta: 4000,
        affinityShift: 'anarchist',
        unlockedFlag: null,
        mode: 'offline_scripted',
      };
    }
    if (mentionsDonut) {
      return {
        reply: `“Aww, Donut’s fans are already flooding the green-room tip jar! Still, if you want to pass me tactical intel past the sweep, slip in a *${cfg.show}* reference before Odette cues us!”`,
        speakerMood: 'amused',
        onScriptBeatAdvance: false,
        suggestedReplies: cfg.hintChips,
        censorHeatDelta: 3,
        viewerDelta: 95000,
        favoriteDelta: 12000,
        affinityShift: 'royal',
        unlockedFlag: null,
        mode: 'offline_scripted',
      };
    }
    return {
      reply: `“Copy that—drone sweep is still sweeping! Remember, talk in harmless 90s Earth TV code (*${cfg.show}*) if you want the encrypted floor hint, or step onto Odette’s soundstage when you’re ready.”`,
      speakerMood: 'on_script',
      onScriptBeatAdvance: false,
      suggestedReplies: cfg.hintChips,
      censorHeatDelta: 5,
      viewerDelta: 55000,
      favoriteDelta: 6000,
      affinityShift: null,
      unlockedFlag: null,
      mode: 'offline_scripted',
    };
  }

  // On-air Odette interview with producer beat steering
  const nextBeat = Math.min(4, beatIndex + 1);
  const beatPivot =
    nextBeat < beats.length
      ? ` Now, steering back to my producer’s card—${beats[nextBeat]}`
      : ' That’s our wrap cue from the control booth—thank you both, and trillions of viewers will be watching your descent!';

  let reply = '';
  let speakerMood = 'on_script';
  let censorHeatDelta = 0;
  let viewerDelta = 120000;
  let favoriteDelta = 14000;
  let affinityShift = null;
  let unlockedFlag = null;

  if (hasCensorTrigger) {
    speakerMood = 'panicked_censor';
    censorHeatDelta = 30;
    viewerDelta = 185000;
    favoriteDelta = 22000;
    affinityShift = 'anarchist';
    unlockedFlag = `odette_ep${floor}_censor_spike`;
    reply = `“*WHOA—audio delay tripped!* Borant’s legal team just gripped my armrest, Carl! Let’s call that… colorful Earth enthusiasm before the feed cuts to a soap ad.${beatPivot}”`;
  } else if (mentionsDonut) {
    speakerMood = 'amused';
    viewerDelta = 260000;
    favoriteDelta = 32000;
    affinityShift = 'royal';
    unlockedFlag = `odette_ep${floor}_donut_moment`;
    reply = `“Princess Donut steals the couch once again! The Princess Posse just crashed two inner-system tip relays—and Mongo looks thrilled.${beatPivot}”`;
  } else if (mentionsFeet) {
    speakerMood = 'shocked';
    viewerDelta = 215000;
    favoriteDelta = 26000;
    affinityShift = 'foot';
    unlockedFlag = `odette_ep${floor}_barefoot_clip`;
    reply = `“Oh dear—I actually heard the System AI purr in my earpiece! It just pinned a 4K zoom of your bare ankles to the top of the crawl feed.${beatPivot}”`;
  } else if (mentionsDefiant) {
    speakerMood = 'shocked';
    censorHeatDelta = 12;
    viewerDelta = 240000;
    favoriteDelta = 29000;
    affinityShift = 'anarchist';
    unlockedFlag = `odette_ep${floor}_defiant_clip`;
    reply = `“Chills across the studio! Betting odds on Earth’s crawlers just jumped twelve points while Borant’s producers furiously chew their clipboards.${beatPivot}”`;
  } else if (mentionsSincere) {
    speakerMood = 'sympathetic';
    viewerDelta = 190000;
    favoriteDelta = 34000;
    affinityShift = 'royal';
    unlockedFlag = `odette_ep${floor}_heart_moment`;
    reply = `“You can hear a pin drop in the mezzanine. Out here, viewers forget those aren’t pixels—they’re neighbors. My compliments to your squad (${reel.survivorsRescued ?? 0} saved so far).${beatPivot}”`;
  } else {
    speakerMood = 'on_script';
    viewerDelta = 145000;
    favoriteDelta = 17000;
    reply = `“Sharp answer—the replay desk is eating that up, and with ${reel.totalKills ?? 0} dungeon kills under your belt you’ve earned the spotlight.${beatPivot}”`;
  }

  const chipSets = [
    [
      '“We aren’t your circus animals. You will not break us.”',
      '“Honestly, Donut does the magic missiles while I take the punches.”',
      '“Keeping my boots off seems to make the System AI generous.”',
    ],
    [
      '“Every trap Borant built just becomes free explosive scrap.”',
      '“Saving Imani, Elle, and our neighbors matters more than ratings.”',
      '“Ask Donut why Mongo keeps eyeballing your studio camera drones.”',
    ],
    [
      '“If a floor rule bends unfairly, we find the exploit and blow the door.”',
      '“The Royal Court takes style seriously—tiaras mandatory, shoes optional.”',
      '“Every surviving crawler on Earth deserves a fair shot downstairs.”',
    ],
    [
      '“Earth is watching. Tell the Syndicate we’re coming down together.”',
      '“Queue up the Princess Posse merch—we’re taking over the feed!”',
      '“No shoes, full stasis pockets, see you on the next floor.”',
    ],
  ];

  return {
    reply,
    speakerMood,
    onScriptBeatAdvance: true,
    suggestedReplies: chipSets[Math.min(chipSets.length - 1, nextBeat)],
    censorHeatDelta,
    viewerDelta,
    favoriteDelta,
    affinityShift,
    unlockedFlag,
    mode: 'offline_scripted',
  };
}

function normalizeInterviewResponse(raw, fallback, mode = 'gemini') {
  if (!raw || typeof raw !== 'object' || typeof raw.reply !== 'string') return fallback;
  const moods = ['amused', 'shocked', 'sympathetic', 'panicked_censor', 'on_script'];
  const affinities = ['anarchist', 'royal', 'foot'];
  return {
    reply: String(raw.reply).slice(0, 650),
    speakerMood: moods.includes(raw.speakerMood) ? raw.speakerMood : fallback.speakerMood,
    onScriptBeatAdvance: typeof raw.onScriptBeatAdvance === 'boolean' ? raw.onScriptBeatAdvance : fallback.onScriptBeatAdvance,
    suggestedReplies:
      Array.isArray(raw.suggestedReplies) && raw.suggestedReplies.length >= 2
        ? raw.suggestedReplies.slice(0, 3).map((s) => String(s).slice(0, 140))
        : fallback.suggestedReplies,
    censorHeatDelta: clampInt(raw.censorHeatDelta, 0, 35, fallback.censorHeatDelta),
    viewerDelta: clampInt(raw.viewerDelta, -50000, 350000, fallback.viewerDelta),
    favoriteDelta: clampInt(raw.favoriteDelta, 0, 45000, fallback.favoriteDelta),
    affinityShift: affinities.includes(raw.affinityShift) ? raw.affinityShift : fallback.affinityShift,
    unlockedFlag: typeof raw.unlockedFlag === 'string' ? raw.unlockedFlag.slice(0, 60) : fallback.unlockedFlag,
    mode,
  };
}

async function handleInterviewRequest(req, res) {
  const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
  if (!checkRateLimit(ip)) {
    return sendJson(res, 429, { error: 'Too many requests' });
  }
  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(res, 400, { error: err.message || 'Bad request' });
  }

  const floor = [2, 3, 4].includes(Number(body.floor)) ? Number(body.floor) : 2;
  const stage = body.stage === 'green_room' ? 'green_room' : 'on_air';
  const beatIndex = clampInt(body.beatIndex, 0, 4, 0);
  const playerMessage = String(body.playerMessage || '').trim().slice(0, 280);
  if (!playerMessage) {
    return sendJson(res, 400, { error: 'playerMessage is required' });
  }

  const sanitized = {
    floor,
    stage,
    beatIndex,
    playerMessage,
    highlightReel: body.highlightReel || {},
    campaignFlags: body.campaignFlags && typeof body.campaignFlags === 'object' ? body.campaignFlags : {},
    history: Array.isArray(body.history) ? body.history.slice(-8) : [],
  };

  const fallback = buildOfflineInterviewReply(sanitized);

  if (process.env.GEMINI_API_KEY || process.env.OLLAMA_MODEL) {
    const beats = INTERVIEW_BEATS[floor];
    const cfg = SITCOM_CONFIG[floor];
    const systemPrompt = [
      'You are writing dialogue for a Dungeon Crawler Carl-inspired RPG.',
      'STRICT SPOILER BOUNDARY: ONLY reference Floors 1-4 (Books 1-3). NEVER mention Floor 5+, future books, or later lore twists.',
      stage === 'green_room'
        ? `You are ZEV, the friendly Kua-Tin Borant PR handler whispering off-air in the Green Room while a Borant Censor Drone sweeps audio. Encourage the player to hide tactical messages in 90s sitcom code—specifically ${cfg.show}. If they use a ${cfg.show} reference, reward them and set unlockedFlag="${cfg.flag}".`
        : `You are ODETTE, the sharp, theatrical, secretly sympathetic alien talk-show host live before trillions of Syndicate viewers. React naturally to whatever Carl/Donut say, then smoothly steer back toward producer beat #${Math.min(4, beatIndex + 1)}: "${beats[Math.min(beats.length - 1, beatIndex)]}".`,
      'Return ONLY valid JSON with keys: reply (2-4 sentences, witty), speakerMood ("amused"|"shocked"|"sympathetic"|"panicked_censor"|"on_script"), onScriptBeatAdvance (boolean), suggestedReplies (array of 3 concise player reply strings), censorHeatDelta (int 0..35), viewerDelta (int -50000..350000), favoriteDelta (int 0..45000), affinityShift ("anarchist"|"royal"|"foot"|null), unlockedFlag (string|null).',
    ].join('\n');

    const userPrompt = JSON.stringify({
      upcomingFloor: floor,
      stage,
      beatIndex,
      highlightReel: sanitized.highlightReel,
      campaignFlags: sanitized.campaignFlags,
      recentHistory: sanitized.history,
      playerSays: playerMessage,
    });

    if (process.env.GEMINI_API_KEY) {
      const aiRaw = await callGeminiJson({ systemPrompt, userPrompt });
      if (aiRaw) {
        return sendJson(res, 200, normalizeInterviewResponse(aiRaw, fallback, 'gemini'));
      }
    }
    if (process.env.OLLAMA_MODEL) {
      const localRaw = await callOllamaJson({ systemPrompt, userPrompt });
      if (localRaw) {
        return sendJson(res, 200, normalizeInterviewResponse(localRaw, fallback, 'ollama'));
      }
    }
  }

  return sendJson(res, 200, fallback);
}

function buildOfflineNpcReply(body) {
  const npcName = String(body.npcName || 'Patron').slice(0, 60);
  const msg = String(body.playerMessage || '').trim().toLowerCase();
  const rapport = clampInt(body.rapport, -2, 3, 0);
  const unlocked = new Set(Array.isArray(body.unlockedClueIds) ? body.unlockedClueIds : []);
  const clues = Array.isArray(body.availableClues) ? body.availableClues : [];
  const freeClue = clues.find((c) => !unlocked.has(c.id) && !c.requiresCheck && rapport >= (c.requiresRapport || 0));
  const checkClue = clues.find((c) => !unlocked.has(c.id) && c.requiresCheck);
  const polite = /thanks|please|drink|meal|broth|smart|great|respect|cheer|nice|donut|help|save/i.test(msg);
  const rude = /shut up|idiot|stupid|loser|kill you|threat|steal|rob/i.test(msg);
  const asksIntel = /boss|where|secret|loot|stash|clue|tip|map|plan|how|shortcut|route|generator|pooka|circus|ledger|juicer|hoarder|dozer|krakaren|amalgam|patch/i.test(msg);

  let reply;
  let mood = 'friendly';
  let revealClueId = null;
  let rapportDelta = 0;

  if (rude) {
    mood = 'wary';
    rapportDelta = -1;
    reply = `“Easy there, crawler—pull that tone on me again and I’ll let the Bopca bouncers toss you back out into the corridor.”`;
  } else if (freeClue && (asksIntel || polite || msg.length >= 6)) {
    mood = 'friendly';
    revealClueId = freeClue.id;
    rapportDelta = polite ? 1 : 0;
    reply = `“Keep your voice low—${freeClue.summary} I’m pinning it straight to your Minimap so you don’t walk in blind.”`;
  } else if (checkClue) {
    mood = polite ? 'amused' : 'wary';
    rapportDelta = polite ? 1 : 0;
    reply = `“That’s all the free chatter I’ve got, Carl. If you want what I know about *${checkClue.title}*, buy a round at the diner or press me with a d20 skill check.”`;
  } else if (polite) {
    mood = 'impressed';
    rapportDelta = 1;
    reply = `“${npcName} raises a mug with a grin. ‘Good luck out there—and keep Donut out of the tip jar.’”`;
  } else {
    mood = 'friendly';
    reply = `“${npcName} taps the scarred bar top. ‘You already logged everything I spotted on this floor. Check the gold [?] pins on your Minimap!’”`;
  }

  return {
    reply,
    mood,
    suggestedTopics: freeClue
      ? [`Ask about ${freeClue.title}`, 'Ask about boss weak spots', 'Order a drink / compliment them']
      : checkClue
      ? ['Ask for the guarded rumor', 'Ask about crafting scrap', 'Swap survival stories']
      : ['Toast to surviving Floor ' + (Number(body.floor) || 1), 'Check on rescued friends', 'Ask about the next stairwell'],
    revealClueId,
    rapportDelta,
    mode: 'offline_scripted',
  };
}

function normalizeNpcResponse(raw, fallback, eligibleFreeIds, mode = 'gemini') {
  if (!raw || typeof raw !== 'object' || typeof raw.reply !== 'string') return fallback;
  const moods = ['friendly', 'wary', 'amused', 'impressed', 'grim'];
  const reveal = typeof raw.revealClueId === 'string' && eligibleFreeIds.has(raw.revealClueId) ? raw.revealClueId : fallback.revealClueId;
  return {
    reply: String(raw.reply).slice(0, 600),
    mood: moods.includes(raw.mood) ? raw.mood : fallback.mood,
    suggestedTopics:
      Array.isArray(raw.suggestedTopics) && raw.suggestedTopics.length >= 2
        ? raw.suggestedTopics.slice(0, 3).map((s) => String(s).slice(0, 90))
        : fallback.suggestedTopics,
    revealClueId: reveal,
    rapportDelta: clampInt(raw.rapportDelta, -1, 1, fallback.rapportDelta),
    mode,
  };
}

async function handleNpcRequest(req, res) {
  const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
  if (!checkRateLimit(ip)) {
    return sendJson(res, 429, { error: 'Too many requests' });
  }
  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(res, 400, { error: err.message || 'Bad request' });
  }

  const playerMessage = String(body.playerMessage || '').trim().slice(0, 280);
  if (!playerMessage) {
    return sendJson(res, 400, { error: 'playerMessage is required' });
  }

  const floor = [1, 2, 3, 4].includes(Number(body.floor)) ? Number(body.floor) : 1;
  const rapport = clampInt(body.rapport, -2, 3, 0);
  const availableClues = Array.isArray(body.availableClues) ? body.availableClues.slice(0, 4) : [];
  const unlockedClueIds = Array.isArray(body.unlockedClueIds) ? body.unlockedClueIds.map(String) : [];
  const eligibleFreeIds = new Set(
    availableClues
      .filter((c) => c && !unlockedClueIds.includes(c.id) && !c.requiresCheck && rapport >= (Number(c.requiresRapport) || 0))
      .map((c) => String(c.id)),
  );

  const sanitized = {
    floor,
    npcId: String(body.npcId || 'npc').slice(0, 50),
    npcName: String(body.npcName || 'Bar Patron').slice(0, 60),
    npcRole: String(body.npcRole || 'Safe Room Patron').slice(0, 80),
    playerMessage,
    rapport,
    campaignFlags: body.campaignFlags && typeof body.campaignFlags === 'object' ? body.campaignFlags : {},
    unlockedClueIds,
    availableClues,
    history: Array.isArray(body.history) ? body.history.slice(-6) : [],
  };

  const fallback = buildOfflineNpcReply(sanitized);

  if (process.env.GEMINI_API_KEY || process.env.OLLAMA_MODEL) {
    const systemPrompt = [
      `You are ${sanitized.npcName} (${sanitized.npcRole}) sitting in a Floor ${floor} Safe Room Taproom in a Dungeon Crawler Carl-inspired RPG.`,
      'STRICT SPOILER BOUNDARY: ONLY reference Floors 1-4 (Books 1-3). NEVER mention Floor 5+.',
      `ONLY reveal clues whose ID is in eligibleFreeClueIds: ${JSON.stringify(Array.from(eligibleFreeIds))}. Never give away check-gated clues for free.`,
      'Return ONLY valid JSON: { reply (2-3 sentences, gritty & witty), mood ("friendly"|"wary"|"amused"|"impressed"|"grim"), suggestedTopics (3 concise strings), revealClueId (eligible id or null), rapportDelta (-1|0|1) }.',
    ].join('\n');
    const userPrompt = JSON.stringify({
      playerSays: sanitized.playerMessage,
      rapport: sanitized.rapport,
      campaignFlags: sanitized.campaignFlags,
      availableClues: sanitized.availableClues,
      unlockedClueIds: sanitized.unlockedClueIds,
      recentHistory: sanitized.history,
    });
    if (process.env.GEMINI_API_KEY) {
      const aiRaw = await callGeminiJson({ systemPrompt, userPrompt, maxOutputTokens: 380 });
      if (aiRaw) {
        return sendJson(res, 200, normalizeNpcResponse(aiRaw, fallback, eligibleFreeIds, 'gemini'));
      }
    }
    if (process.env.OLLAMA_MODEL) {
      const localRaw = await callOllamaJson({ systemPrompt, userPrompt });
      if (localRaw) {
        return sendJson(res, 200, normalizeNpcResponse(localRaw, fallback, eligibleFreeIds, 'ollama'));
      }
    }
  }

  return sendJson(res, 200, fallback);
}

const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url || '/', `http://localhost:${PORT}`);
  if (reqUrl.pathname === '/healthz') {
    return sendJson(res, 200, {
      status: 'ok',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      ollamaModel: process.env.OLLAMA_MODEL || null,
    });
  }

  if (reqUrl.pathname === '/api/dialogue/interview' && req.method === 'POST') {
    return handleInterviewRequest(req, res);
  }

  if (reqUrl.pathname === '/api/dialogue/npc' && req.method === 'POST') {
    return handleNpcRequest(req, res);
  }

  const safePath = path.normalize(decodeURIComponent(reqUrl.pathname)).replace(/^(\.\.[/\\])+/, '');
  let targetPath = path.join(DIST_DIR, safePath);

  if (fs.existsSync(targetPath) && fs.statSync(targetPath).isDirectory()) {
    targetPath = path.join(targetPath, 'index.html');
  }

  if (!fs.existsSync(targetPath)) {
    targetPath = path.join(DIST_DIR, 'index.html');
  }

  try {
    const ext = path.extname(targetPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const content = fs.readFileSync(targetPath);
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=31536000, immutable',
    });
    res.end(content);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  }
});

server.listen(PORT, HOST, () => {
  console.log(`World Dungeon server listening at http://localhost:${PORT}`);
});

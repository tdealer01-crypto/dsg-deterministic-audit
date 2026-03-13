import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import Database from "better-sqlite3";

const db = new Database("audit.db");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS audit_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    epoch TEXT NOT NULL,
    sequence INTEGER NOT NULL,
    region_id TEXT NOT NULL,
    state_hash TEXT NOT NULL,
    entropy REAL NOT NULL,
    gate_result TEXT NOT NULL,
    z3_proof_hash TEXT NOT NULL,
    executor_id TEXT NOT NULL,
    signature TEXT NOT NULL,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS governance_actions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    action TEXT NOT NULL,
    reason TEXT NOT NULL,
    trigger_sequence INTEGER,
    signed_by TEXT NOT NULL,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

// Seed some data if empty
const count = db.prepare("SELECT COUNT(*) as count FROM audit_events").get() as { count: number };
if (count.count === 0) {
  const regions = ["asia-southeast1", "eu-central-1", "us-east-1"];
  const epoch = "GEN5-EPOCH-001";
  
  for (let seq = 102340; seq <= 102348; seq++) {
    for (const region of regions) {
      const isDivergent = seq === 102347 && region === "us-east-1";
      const stateHash = isDivergent ? "e82b...f12" : "9fa3e21...";
      const entropy = 0.3 + Math.random() * 0.6;
      const gateResult = entropy > 0.8 ? "STABILIZE" : "ALLOW";
      
      db.prepare(`
        INSERT INTO audit_events (epoch, sequence, region_id, state_hash, entropy, gate_result, z3_proof_hash, executor_id, signature)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        epoch,
        seq,
        region,
        stateHash,
        entropy,
        gateResult,
        "a9f321c...",
        "asia-southeast1",
        "ed25519:abc123..."
      );
    }
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.post("/api/v1/audit/event", (req, res) => {
    const { epoch, sequence, region_id, state_hash, entropy, gate_result, z3_proof_hash, executor_id, signature } = req.body;
    
    try {
      db.prepare(`
        INSERT INTO audit_events (epoch, sequence, region_id, state_hash, entropy, gate_result, z3_proof_hash, executor_id, signature)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(epoch, sequence, region_id, state_hash, entropy, gate_result, z3_proof_hash, executor_id, signature);
      
      res.status(201).json({ status: "success" });
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  app.get("/api/v1/audit/determinism/:sequence", (req, res) => {
    const sequence = parseInt(req.params.sequence);
    const events = db.prepare("SELECT * FROM audit_events WHERE sequence = ?").all(sequence) as any[];
    
    if (events.length === 0) {
      return res.status(404).json({ error: "Sequence not found" });
    }

    const hashes = events.map(e => e.state_hash);
    const allMatch = hashes.every(h => h === hashes[0]);
    
    const regions: Record<string, string> = {};
    events.forEach(e => {
      const regionKey = e.region_id.split("-")[0]; // simple mapping
      regions[regionKey] = e.state_hash === hashes[0] ? "MATCH" : "DIVERGE";
    });

    res.json({
      sequence,
      status: allMatch ? "CONSISTENT" : "DIVERGE",
      regions
    });
  });

  app.get("/api/v1/audit/entropy", (req, res) => {
    const from = parseInt(req.query.from as string) || 0;
    const to = parseInt(req.query.to as string) || 999999;
    
    const data = db.prepare(`
      SELECT sequence as seq, AVG(entropy) as entropy, gate_result as gate 
      FROM audit_events 
      WHERE sequence >= ? AND sequence <= ?
      GROUP BY sequence
      ORDER BY sequence ASC
    `).all(from, to);
    
    res.json(data);
  });

  app.get("/api/v1/audit/proof/:sequence", (req, res) => {
    const sequence = parseInt(req.params.sequence);
    const events = db.prepare("SELECT z3_proof_hash FROM audit_events WHERE sequence = ?").all(sequence) as any[];
    
    if (events.length === 0) {
      return res.status(404).json({ error: "Sequence not found" });
    }

    const hashes = events.map(e => e.z3_proof_hash);
    const consistent = hashes.every(h => h === hashes[0]);

    res.json({
      sequence,
      proof_hash: hashes[0],
      consistent
    });
  });

  app.post("/api/v1/governance/freeze", (req, res) => {
    const { reason, trigger_sequence, signed_by } = req.body;
    db.prepare(`
      INSERT INTO governance_actions (action, reason, trigger_sequence, signed_by)
      VALUES (?, ?, ?, ?)
    `).run("FREEZE", reason, trigger_sequence, signed_by);
    
    res.json({ status: "GLOBAL_FREEZE_EXECUTED" });
  });

  app.get("/api/v1/public/proof/:sequence", (req, res) => {
    const sequence = parseInt(req.params.sequence);
    const event = db.prepare("SELECT epoch, sequence, state_hash, gate_result, z3_proof_hash FROM audit_events WHERE sequence = ? LIMIT 1").get(sequence) as any;
    
    if (!event) {
      return res.status(404).json({ error: "Sequence not found" });
    }

    res.json(event);
  });

  // Debug/Demo Endpoints
  app.post("/api/v1/debug/generate", (req, res) => {
    const { diverge } = req.body;
    const lastEvent = db.prepare("SELECT sequence FROM audit_events ORDER BY sequence DESC LIMIT 1").get() as any;
    const nextSeq = (lastEvent?.sequence || 102340) + 1;
    const regions = ["asia-southeast1", "eu-central-1", "us-east-1"];
    const epoch = "GEN5-EPOCH-001";
    
    const baseHash = `hash_${Math.random().toString(36).substring(7)}`;
    
    for (const region of regions) {
      const isDivergent = diverge && region === "us-east-1";
      const stateHash = isDivergent ? `diverge_${Math.random().toString(36).substring(7)}` : baseHash;
      const entropy = diverge ? 0.85 + Math.random() * 0.1 : 0.2 + Math.random() * 0.4;
      const gateResult = entropy > 0.8 ? "STABILIZE" : "ALLOW";
      
      db.prepare(`
        INSERT INTO audit_events (epoch, sequence, region_id, state_hash, entropy, gate_result, z3_proof_hash, executor_id, signature)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        epoch,
        nextSeq,
        region,
        stateHash,
        entropy,
        gateResult,
        "a9f321c...",
        "asia-southeast1",
        "ed25519:abc123..."
      );
    }
    
    res.json({ sequence: nextSeq, status: diverge ? "DIVERGED" : "CONSISTENT" });
  });

  app.post("/api/v1/debug/reset", (req, res) => {
    db.prepare("DELETE FROM audit_events").run();
    db.prepare("DELETE FROM governance_actions").run();
    res.json({ status: "reset_complete" });
  });

  // Summary endpoint for the dashboard
  app.get("/api/v1/audit/summary", (req, res) => {
    const lastEvent = db.prepare("SELECT * FROM audit_events ORDER BY sequence DESC LIMIT 1").get() as any;
    const recentEvents = db.prepare("SELECT DISTINCT sequence FROM audit_events ORDER BY sequence DESC LIMIT 10").all() as any[];
    
    const matrix = recentEvents.map(row => {
      const seq = row.sequence;
      const regionEvents = db.prepare("SELECT region_id, state_hash FROM audit_events WHERE sequence = ?").all(seq) as any[];
      const firstHash = regionEvents[0]?.state_hash;
      
      const regions: Record<string, string> = {};
      regionEvents.forEach(re => {
        regions[re.region_id] = re.state_hash === firstHash ? "MATCH" : "DIVERGE";
      });
      
      return {
        sequence: seq,
        regions
      };
    });

    const freezeLog = db.prepare("SELECT * FROM governance_actions ORDER BY timestamp DESC LIMIT 5").all();

    res.json({
      header: {
        epoch: lastEvent?.epoch || "N/A",
        status: matrix.some(m => Object.values(m.regions).includes("DIVERGE")) ? "DIVERGE" : "CONSISTENT",
        lastSeq: lastEvent?.sequence || 0,
        globalHash: lastEvent?.state_hash || "N/A"
      },
      matrix,
      freezeLog
    });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();

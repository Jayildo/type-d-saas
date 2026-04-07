const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

// Read .env file
const envPath = path.join(__dirname, ".env");
const envContent = fs.readFileSync(envPath, "utf8");

// Extract DATABASE_URL
const match = envContent.match(/DATABASE_URL="?([^"\n]+)"?/);
if (!match) {
  console.error("DATABASE_URL not found in .env");
  process.exit(1);
}

const dbUrl = match[1];

// Derive DIRECT_URL: same host but port 5432 instead of 6543
const directUrl = dbUrl.replace(":6543/", ":5432/");

console.log("Using DIRECT_URL with session pooler (port 5432)");
console.log("Running prisma db push...");

try {
  execSync("npx prisma db push --accept-data-loss", {
    cwd: __dirname,
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: dbUrl, DIRECT_URL: directUrl },
    timeout: 120000,
  });
  console.log("Schema push completed!");
} catch (err) {
  console.error("Schema push failed:", err.message);
  process.exit(1);
}

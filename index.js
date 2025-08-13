import { config } from "./config/config.js";

import "./database/db.js";

import express from "express";
import path from "path";
import bodyParser from "body-parser";
import cors from "cors";
import { fileURLToPath } from "url";
import { dirname } from "path";

import authApi from "./routes/auth.js";
import spinnerApi from "./routes/spinner.js";
import referralApi from "./routes/referral.js";
import dailyRewardsApi from "./routes/dailyRewardsApi.js";
import dailyloginBonusApi from "./routes/dailyLoginBonusApi.js";
import dailytasks from "./routes/dailytasks.js";
import getBalance from "./Transactions/getBalance.js";
import sendTransaction from "./Transactions/rewardTransfer.js";
import transaction from "./routes/transaction.js";
import getPublicKey from "./Transactions/mnemonic-privatekey.js";
import gamesList from "./routes/gameList.js";
import master from "./routes/master.js";
import shopapi from "./routes/shop.js";
import pzpTotalSupply from "./routes/totalSupply.js";
import adminDashboard from "./routes/adminDashboard.js";
import gameRoute from "./routes/game.js";
import earnLudyRoute from "./routes/earnLudyRoutes.js";
import adminRoutes from "./routes/adminRoutes/index.js";

import { insertDefaults } from "./utility/defaultData.js";
// __dirname workaround for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// const WEBHOOK_URL = config.server.webhookUrl;
// const pysonUrl = config.thirdParty.pysonUrl;
const PORT = config.server.port || 8000;

const app = express();
app.use(express.json());
app.use(cors());
app.use(bodyParser.urlencoded({ extended: false }));
app.use(bodyParser.json());

//#region Routes
app.use("/api", authApi);
app.use("/api", spinnerApi);
app.use("/api", getBalance);
app.use("/api", sendTransaction);
app.use("/api", getPublicKey);
app.use("/api", dailyRewardsApi);
app.use("/api", dailyloginBonusApi);
app.use("/api", dailytasks);
app.use("/api", gamesList);
app.use("/api", referralApi);
app.use("/api", transaction);
app.use("/api", master);
app.use("/api", shopapi);
app.use("/api", pzpTotalSupply);
app.use("/api", adminDashboard);
app.use("/api", gameRoute);
app.use("/api", earnLudyRoute);
app.use("/api/admin", adminRoutes);
//#endregion

app.use("/static", express.static("./static/"));
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

// Serve static files from the dist folder (compiled Svelte app)
app.use(express.static(path.join(__dirname, "dashboard/dist")));

// Serve the Svelte app at the root
app.get("/admin", (req, res) => {
  res.sendFile(path.join(__dirname, "dashboard/dist/index.html"));
});

app.get("/profile_images", (req, res) => {
  res.sendFile(path.join(__dirname, "profile_images"));
});

// Serve static files from the "public" directory
app.use(express.static(path.join(__dirname, "public")));

// Start server and set up webhook
app.listen(PORT, async () => {
  console.log(`Server is running on port ${PORT}`);

  if (config.env === "production") {
    console.log("Running on Production");
  } else {
    console.log("Running on Staging");
  }
  insertDefaults();
});

app.get("/", (req, res) => {
  res.send("Server is running");
});



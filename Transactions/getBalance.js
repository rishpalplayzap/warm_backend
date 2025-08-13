import { getHttpEndpoint } from "@orbs-network/ton-access";
import { TonClient, fromNano } from "@ton/ton";

import express from 'express';
const router = express.Router();
import dotenv from 'dotenv';
import { handleRequest } from "../helpers/requestHandler/asyncHandler.js";
import { makeResponse } from "../helpers/index.js";
dotenv.config();

router.get('/getBalance', handleRequest( async function (req, res) {

  // initialize ton rpc client on testnet
  const endpoint = await getHttpEndpoint({ network: "testnet" });
  const client = new TonClient({ endpoint });
  if(!req.headers['walletaddress']) {
   return makeResponse(res, 400, false, "Wallet address is required", {});
  }

  // query balance from chain
  const balance = await client.getBalance(req.headers['walletaddress']);
  
  const data = {
      "balance": 0,
      "nativeBalance": fromNano(balance),
    }

  return makeResponse(res, 200, true, "Wallet balance fetcehd successfully", {data});

}));

export default router;
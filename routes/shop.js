import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const shopList = require('../controllers/shopList.json');
import express from "express";
const router = express.Router();
import { UserMiddleware, AdminMiddleware } from "../utility/tokenAuthService.js";
import  *  as bank  from "../utility/walletService.js";
import { numberToSlug, slugType } from "../utility/cypher.js";
import { ethers } from "ethers";
import {
  ticketConversion,
  convertTicketsToPZP,
  createUserWallet,
  getEvmBalance,
  withdrawPzpCore,
  deductEvmBalance,
  transferEvmNativeBalance,
  checkSwapLimit,
  checkWithdrawLimit,
  transferPzpReward
} from "../controllers/shop.js";
import prisma from "../prisma/db.js";
import { handleRequest } from '../helpers/requestHandler/asyncHandler.js';
import { makeResponse } from '../helpers/index.js';

router.get("/getShopList", async function (req, res) {
  return res.status(200).json(shopList);
});

router.post("/updateOnchainTransaction", UserMiddleware, async function (req, res) {
  const { item_id, transactionHash } = req.body;
  const userId = req.userId;
  const shop = shopList.find((shop) => shop.item_id === item_id);
  const amount = shop?.price || 0;

  if (!amount || !item_id || !transactionHash) {
    return res.status(500).json("amount, item_id, transactionHash are required");
  }
  if (amount <= 0) return res.status(500).json("amount should be greater than 0");
  if (item_id == "" || item_id == null) return res.status(500).json("item_id is null or empty");

  // let r = await bank.updateCurrency(
  //   userId,
  //   amount,
  //   bank.currencies.pzp_ton,
  //   bank.operations.debit,
  //   bank.transactiontype.shop_item_purchase,
  //   transactionHash,
  //   "pending"
  // );

  for (const shop of shopList) {
    if (shop.item_id === item_id) {
      let history = await prisma.userWalletHistory.create({
        data: {
          user_id: userId,
          item_id: item_id,
          from_amount: amount,
          from_currency: bank.currencies.pzp_ton,
          operation: bank.operations.debit,
          transaction_type: bank.transactiontype.shop_item_purchase,
          transaction_hash: transactionHash,
          status: "pending",
          to_amount: shop.quantity,
          to_currency: shop.reward_type,
        },
      });

      // reward user with gems
      try {
        await bank.updateCurrency(userId, shop.quantity, bank.currencies.virtual1, bank.operations.credit, bank.transactiontype.shop_item_purchase, transactionHash);
      } catch (err) {
        console.log(err);
        return res.status(500).json(err);
      }

      // update wallet history with reward and status to success
      try {
        await prisma.userWalletHistory.update({
          where: {
            id: history.id,
          },
          data: {
            status: "success",
          },
        });
      } catch (err) {
        console.log(err);
        return res.status(500).json(err);
      }

      console.log("transactionHash", transactionHash);
      return res.status(200).json({ result2: "Rewarded", slug: numberToSlug(history.id, slugType.transactionHash) });
    }
  }

  // This will only be hit if no item_id is found in shopList
  return res.status(500).json({ result2: "item_id not found" });
});

router.get("/wallet-history", UserMiddleware, async function (req, res) {
  try {
    const userId = req.userId;

    const userWallet = await prisma.wallets.findUnique({
      where: { id: userId },
      select: {
        pzpEvmWallet: true,
      }
    });

    console.log("Fetching wallet history for user:", userId);
    

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;

    // Get total count
    const totalCount = await prisma.userWalletHistory.count({
      where: { user_id: userId },
    });

    // Get paginated records
    let history = await prisma.userWalletHistory.findMany({
      where: { user_id: userId },
      skip: offset,
      take: limit,
      orderBy: { createdAt: 'desc' },
    });

    // Add slug to each entry
    history = history.map((item) => ({
      ...item,
      slug: numberToSlug(item.id),
    }));

    return res.status(200).json({
      success: true,
      data: {
        history,
        userWallet: userWallet?.pzpEvmWallet || null,
        pagination: {
          totalRecords: totalCount,
          pages: Math.ceil(totalCount / limit),
        },
      },
    });
  } catch (error) {
    console.error("Error fetching wallet history:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch wallet history",
    });
  }
});


router.post("/ticketSwap", UserMiddleware, async function (req, res) {
  const { amount } = req.body;
  const userId = req.userId;

  let result = await ticketConversion(userId, amount);

  return res.status(200).json(result);
});

router.get("/getTicketSwapLimit", UserMiddleware, async function (req, res) {
  const userId = req.userId;
  const amount = req.headers["amount"];

  let result = await checkSwapLimit(userId, amount);
  return res.status(200).send({ swapLimit: result });
});

router.get("/ticketConversion", async function (req, res) {
  let result = await convertTicketsToPZP(1);
  return res.status(200).json({ pzp: result });
});

router.get("/getWithdrawLimit", UserMiddleware, async function (req, res) {
  const userId = req.userId;
  const amount = req.headers["amount"];

  let result = await checkWithdrawLimit(userId, amount);
  return res.status(200).send({ withdrawLimit: result });
});

router.post("/wallet/withdraw", UserMiddleware, async function (req, res) {
  const { amount, toAddress } = req.body;
  const symbol = req.headers["symbol"];
  const userId = req.userId;

  {
    // -- checks start
    let user = await prisma.users.findUnique({
      where: {
        id: userId,
      },
      include: {
        Wallets: true,
      },
    });

    if (!user) return res.status(200).json({ status: 0, message: "user not found" });
    if (amount <= 0) return res.status(200).json({ status: 0, message: "amount should be greater than 0" });
    if (!user.Wallets?.pzpEvmWallet) return res.status(200).json({ status: 0, message: "wallet not found" });
    // -- checks end
  }
  let result = await withdrawPzpCore(userId, amount, toAddress);
  return res.status(200).json({ status: 1, message: result });
});

// ---- evm chain
router.post("/purchaseWithEvm", UserMiddleware, async function (req, res) {
  const { item_id } = req.body;
  const userId = req.userId;
  const shop = shopList.find((shop) => shop.item_id === item_id);
  console.log("shop.price");
  console.log(shop.price);
  const amount = shop?.price || 0;
  console.log(amount);

  const user = await prisma.users.findUnique({
    where: {
      id: userId,
    },
    include: {
      Wallets: true,
    },
  });

  if (!user) return res.status(500).json("user not found");
  if (amount <= 0) return res.status(500).json("amount should be greater than 0");
  if (!user.Wallets?.pzpEvmWallet) return res.status(500).json("User don't have connected evm wallet");
  if (item_id == "" || item_id == null) return res.status(500).json("item_id is null or empty");

  console.log("user.pzpEvmWallet", user.Wallets.pzpEvmWallet);
  // check user native balance using getEvmBalance api
  let result = await getEvmBalance(user.Wallets.pzpEvmWallet);
  let data = result.result.data;

  if (result.status == 500) return res.status(500).json(result.msg);
  if (data.balance < amount) return res.status(500).json("insufficient balance");
  if (data.nativeBalance < 0.002) {
    console.log("insuff native, transfering native....");
    // transfer native
    let result = await transferEvmNativeBalance(user, process.env.EncryptionKey, 0.002);
    if (result.status == 500) return res.status(500).json(result.msg);
  }
  console.log("deductEvmBalance....");
  let result2 = await deductEvmBalance(user.Wallets.evmWalletPapi, amount, process.env.EncryptionKey);
  if (result2.status == 500) return res.status(500).json(result.msg);

  // entry in user wallet history
  let transactionHash = result2.msg.txhash;
  console.log("transactionHash", transactionHash);
  // let r = await bank.updateCurrency(
  //   userId,
  //   amount,
  //   bank.currencies.pzp_core,
  //   bank.operations.debit,
  //   bank.transactiontype.shop_item_purchase,
  //   transactionHash
  // );

  let history;
  try {
    history = await prisma.userWalletHistory.create({
      data: {
        user_id: userId,
        item_id: item_id,
        from_amount: amount,
        from_currency: bank.currencies.pzp_core,
        operation: bank.operations.debit,
        transaction_type: bank.transactiontype.shop_item_purchase,
        transaction_hash: transactionHash,
        status: "pending",
        to_amount: shop.quantity,
        to_currency: shop.reward_type,
      },
    });
  } catch (err) {
    console.log(err);
    return res.status(500).json(err);
  }

  // reward user with gems
  try {
    await bank.updateCurrency(userId, shop.quantity, bank.currencies.virtual1, bank.operations.credit, bank.transactiontype.shop_item_purchase, transactionHash);
  } catch (err) {
    console.log(err);
    return res.status(500).json(err);
  }

  // update wallet history with reward and status to success
  try {
    await prisma.userWalletHistory.update({
      where: {
        id: history.id,
      },
      data: {
        status: "success",
        to_amount: shop.quantity,
        to_currency: bank.currencies.virtual1,
      },
    });
  } catch (err) {
    console.log(err);
    return res.status(500).json(err);
  }

  let slug = numberToSlug(history.id, slugType.purchase);
  return res.status(200).json({ result2, slug });
});

router.get("/create-wallet", handleRequest (async function (req, res) {
  const wallet1 = ethers.Wallet.createRandom();
  return makeResponse(res, 200, true, "Wallet created successfully", {
    walletAddress: wallet1.address,
    ppk: wallet1.privateKey
  });
}));

router.get("/get-evm-balance", handleRequest( async function (req, res) {
  let result = await getEvmBalance(req.query.walletaddress);
  // return res.status(result.status).json(result);
  const response = {
    status: result.status,
    ...result.data
  };
 return makeResponse(res, 200, true, result.msg, {...response})
}));

router.post("/setTonWallet", UserMiddleware, async function (req, res) {
  const { tonWallet } = req.body;
  const user_id = req.userId;
  await prisma.wallets.upsert({
    where: {
      id: user_id,
    },
    update: {
      tonWallet: tonWallet, // Fields to update if the record exists
      isTonActive: true,
    },
    create: {
      id: user_id,
      tonWallet: tonWallet, // Fields to create if the record doesn't exist
      isTonActive: true,
    },
  });

  res.status(200).json({ msg: "wallet updated" });
});

router.get("/get-or-create-user-evm-wallet", UserMiddleware, handleRequest( async function (req, res) {
  const userId = req.userId;
  let wallet = await createUserWallet(userId);

  return makeResponse(res, 200, true, "EVM wallet created successfully", {
    evm_wallet: wallet,
    user_id: userId
  });
}));

export default router;

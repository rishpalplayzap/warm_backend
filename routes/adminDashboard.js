import prisma from "../prisma/db.js";
import  *  as dbQuery  from "../database/dbQuery.js";
import { AdminMiddleware } from "../utility/tokenAuthService.js";
import  *  as bank  from "../utility/walletService.js";
import { numberToSlug, slugType } from "../utility/cypher.js";
import express from "express";
const router = express.Router();
import { getEvmBalance, deductEvmBalance, transferPzpReward, transferEvmNativeBalance } from "../controllers/shop.js";
import { makeResponse, responseMessages, statusCodes } from "../helpers/index.js";
const { SUCCESS, BAD_REQUEST, SERVER_ERROR } = statusCodes;


router.get("/admin/whitelisteIds", async function (req, res) {
  let data = await prisma.master.findUnique({
    where: {
      key: "admins",
    },
  });
  return res.status(200).json({ status: 1, ids: data.data1.ids });
});

router.get("/admin/requests/withdrawCore", AdminMiddleware, async function (req, res) {
  console.log("--------skdlaksdkl");
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.perPage) || 10;

  // Calculate the offset
  const skip = (page - 1) * limit;

  let data = await prisma.userWalletHistory.findMany({
    where: {
      status: "pending",
      transaction_type: bank.transactiontype.withdrawCore,
    },
    include: {
      User: {
        select: {
          username: true,
          Wallets: {
            select: {
              pzpEvmWallet: true,
            },
          },
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
    take: limit,
    skip: skip,
  });
  return res.status(200).json({ status: 1, data: data });
});
router.get("/admin/requests/swapV2_core", AdminMiddleware, async function (req, res) {
  let data = await prisma.userWalletHistory.findMany({
    where: {
      status: "pending",
      transaction_type: bank.transactiontype.virtual2_core_conversion,
    },
  });
  console.log(data);

  return res.status(200).json({ status: 1, data: data });
});

router.post("/admin/approve/withdraw", AdminMiddleware, async function (req, res) {
  const { txnId } = req.body;

  let type = bank.transactiontype.withdrawCore;

  console.log("txnId", txnId);
  console.log("type", type);
  let data = await prisma.userWalletHistory.findFirst({
    where: {
      id: txnId,
      status: "pending",
      transaction_type: type,
    },
    include: {
      User: {
        include: {
          Wallets: {
            select: {
              pzpEvmWallet: true,
              evmWalletPapi: true,
            },
          },
        },
      },
    },
  });

  console.log("data", data);

  if (data.length == 0) {
    return res.status(500).json({ status: 0, message: "no pending transactions" });
  }

  // check native balance

  let amount = data.to_amount;
  let commissionAmount = data.from_amount - data.to_amount;
  let fromAddress = data.User.Wallets.pzpEvmWallet;
  let user = data.User;
  let recieverAddress = data.to_address;

  if (amount <= 0) {
    return res.status(500).json({ status: 0, message: "amount can not be negative or zero" });
  }

  // check if enough PZP balance
  let balance = await getEvmBalance(fromAddress);
  if (balance.status == 500) return res.status(500).json(balance.msg);

  if (balance.result.data.balance < amount) {
    return res.status(500).json({ status: 0, message: "insufficient balance" });
  }

  // check native balance
  console.log("balance.result.data.nativeBalance", balance.result.data.nativeBalance);
  console.log("balance--", balance);
  if (balance.result.data.nativeBalance < 0.003) {
    console.log("balance.result.data.nativeBalance", balance.result.data.nativeBalance);

    let result = await transferEvmNativeBalance(user, process.env.EncryptionKey, 0.004);

    if (result.status == 500) return res.status(500).json(result.msg);
  }

  let result2 = await deductEvmBalance(
    user.Wallets.evmWalletPapi, // SHOULD BE PRIVATE KEY
    amount,
    process.env.EncryptionKey,
    recieverAddress, // RECIEVER ADDRESS NEVER SAVED
    type
  );
  if (result2.status == 500) return res.status(500).json(result2.msg);

  try {
    await prisma.userWalletHistory.update({
      where: {
        id: txnId,
      },
      data: {
        status: "success",
        transaction_hash: result2.msg.txhash,
      },
    });
  } catch (err) {
    console.log(err);
    return res.status(500).json(err);
  }

  console.log("commissionAmount", commissionAmount);

  let result3 = await deductEvmBalance(
    user.Wallets.evmWalletPapi, // SHOULD BE PRIVATE KEY
    commissionAmount,
    process.env.EncryptionKey,
    "0x1f3Fe05ec1ad72B3295064Fb5A64023dE022e2C2", // RECIEVER ADDRESS NEVER SAVED
    type
  );
  if (result3.status == 500) return res.status(500).json(result3.msg);

  return res.status(200).json("result");
});

router.post("/admin/approve/rewardSwap", AdminMiddleware, async function (req, res) {
  const { txnId } = req.body;
  console.log("txnId", txnId);

  let data = await prisma.userWalletHistory.findFirst({
    where: {
      id: txnId,
      status: "pending",
      transaction_type: bank.transactiontype.virtual2_core_conversion,
      to_currency: bank.currencies.pzp_core,
    },
    include: {
      User: { include: { Wallets: { select: { pzpEvmWallet: true } } } },
    },
  });

  if (data == null) {
    return res.status(500).json({ status: 0, message: "no pending transactions" });
  }

  console.log("data", data);

  let amount = data.to_amount;
  let id = data.id;

  if (amount <= 0) {
    return res.status(500).json({ status: 0, message: "amount can not be negative or zero" });
  }

  let result2 = await transferPzpReward(data.User.Wallets.pzpEvmWallet, amount, process.env.EncryptionKey);
  console.log("result2", result2);
  if (result2.status == 500) {
    try {
      await prisma.userWalletHistory.update({
        where: {
          id: txnId,
        },
        data: {
          status: "failed",
          transaction_hash: result2,
        },
      });
    } catch (err) {
      console.log(err);
      return res.status(500).json(err);
    }

    return res.status(500).json(result2);
  }

  // update entry in user wallet history
  try {
    await prisma.userWalletHistory.update({
      where: {
        id: txnId,
      },
      data: {
        status: "success",
        transaction_hash: result2.msg.hash,
      },
    });
  } catch (err) {
    console.log(err);
    return res.status(500).json(err);
  }

  let slug = numberToSlug(id, slugType.swap);
  return res.status(200).json({ result2, slug });
});

router.get("/admin/getSwapRequests", AdminMiddleware, async function (req, res) {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.perPage) || 10;

  // Calculate the offset
  const skip = (page - 1) * limit;

  let data = await prisma.userWalletHistory.findMany({
    where: {
      transaction_type: bank.transactiontype.virtual2_core_conversion,
    },
    orderBy: {
      createdAt: "desc",
    },
    include: {
      User: { select: { username: true } },
    },
    take: limit,
    skip: skip,
  });
  return res.status(200).json({ status: 1, data: data });
});

router.patch("/api/admin/decline/rewardSwap", AdminMiddleware, async function (req, res) {
  const { txnId } = req.body;

  try {
    await prisma.userWalletHistory.update({
      where: {
        id: txnId,
      },
      data: {
        status: "declined",
      },
    });
    return res.status(200).json({ status: 1, message: "request declined" });
  } catch (err) {
    console.log(err);
    return res.status(500).json(err);
  }
});

router.post("/admin/rewardTransfer", AdminMiddleware, async function (req, res) {
  const { tgId, currency, amount } = req.body;
  await dbQuery
    .updateBalance(tgId, amount, currency)
    .then((result) => {
      return res.status(200).json({ status: 1, data: result });
    })
    .catch((error) => {
      console.error(error);
      return res.status(500).send("An error occurred while updating the daily rewards. " + error);
    });
});

router.post("/admin/updateNtransferPzp", async function (req, res) {
  const { addresses, amounts } = req.body;

  const myHeaders = new Headers();
  myHeaders.append("Authorization", process.env.Authorization);
  myHeaders.append("WEB", "4");
  myHeaders.append("Content-Type", "application/json");

  const raw = JSON.stringify({
    user: {
      wallet_ary: addresses,
      amount_ary: amounts,
    },
  });

  const requestOptions = {
    method: "PATCH",
    headers: myHeaders,
    body: raw,
    redirect: "follow",
  };

  fetch(`${process.env.BASE_URL}/api/users/tg_rewards`, requestOptions)
    .then((response) => response.text())
    .then(() => {
      const myHeaders = new Headers();
      myHeaders.append("key", process.env.Blockpuri_Key);
      myHeaders.append("papi", process.env.Blockpuri_Papi);
      myHeaders.append("symbol", "pzp_core");
      myHeaders.append("Content-Type", "application/json");

      const raw = JSON.stringify({
        FunctionName: "ContestReward",
        AmountWinArray: amounts,
        RecieverArrayAddress: addresses,
        CommissionAmount: 0,
        CommissionAddress: "0xD38bc065113F482D0F07108511b98a198a2B52E9",
      });

      const requestOptions = {
        method: "POST",
        headers: myHeaders,
        body: raw,
        redirect: "follow",
      };

      fetch(`${process.env.Blockpuri_BaseUrl}/api/escrowPZP`, requestOptions)
        .then((response) => response.text())
        .then((result) => {
          return res.status(200).json({ status: 1, data: result });
        })
        .catch((error) => console.error(error));
    })
    .catch((error) => console.error(error));
});



export default router;

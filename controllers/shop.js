import prisma from "../prisma/db.js";
import  *  as bank  from "../utility/walletService.js";
import { encrypt, decrypt, numberToSlug, slugType } from "../utility/cypher.js";
import { ethers } from "ethers";
import { startOfDay, endOfDay } from "date-fns"; // help calculate start and end of the day

async function ticketConversion(user_id, ticketAmount) {
  const user = await prisma.users.findUnique({
    where: {
      id: user_id,
    },
  });

  if (!user) return { status: 0, msg: "user not found" };

  // check for swap limit

  let swapLimit = await checkSwapLimit(user_id, ticketAmount);
  if (swapLimit.status == 0) return { status: 0, msg: "swap limit reached" };

  let minSwap = await prisma.master.findFirst({
    where: {
      key: "ticketMinSwap",
    },
  });

  if (ticketAmount < minSwap.data2) return { status: 0, msg: "swap amount should be greater than minimum swap amount" };

  let balance = await bank.getBalance(user_id);

  if (balance.virtual2 < ticketAmount || ticketAmount < 1) return { status: 0, msg: "insufficient balance" };

  let newBalance = balance.virtual2 - ticketAmount;

  await bank.updateCurrency(user_id, ticketAmount, bank.currencies.virtual2, bank.operations.debit, bank.transactiontype.virtual2_core_conversion, null);

  //calculate percentage here
  const result = await prisma.Master.findUnique({
    where: { key: "ticketSwapFee" },
  });
  let fee = result.data2;

  let toAmount = ticketAmount * (1 - fee / 100);
  let toPzpAfterConversion = await convertTicketsToPZP(toAmount);

  // check if isTonActive true or false
  let wallet = await prisma.wallets.findUnique({
    where: {
      id: user_id,
    },
  });
  let isTonActive = wallet.isTonActive;

  let history = await prisma.userWalletHistory.create({
    data: {
      user_id: user_id,
      from_amount: ticketAmount,
      from_currency: bank.currencies.virtual2,
      operation: bank.operations.debit,
      transaction_type: bank.transactiontype.virtual2_core_conversion,
      transaction_hash: null,
      status: "pending",
      to_amount: toPzpAfterConversion,
      to_currency: isTonActive ? bank.currencies.pzp_ton : bank.currencies.pzp_core,
    },
  });

  let slug = numberToSlug(history.id, slugType.swap);
  return { status: 1, msg: { virtual2: newBalance, slug: slug } };
}

async function withdrawPzpCore(user_id, amount, toAddress) {
  const user = await prisma.users.findUnique({
    where: {
      id: user_id,
    },
    include: {
      Wallets: true,
    },
  });

  if (!user) return { status: 0, msg: "user not found" };

  let withdrawLimit = await checkWithdrawLimit(user_id, amount);
  if (withdrawLimit.status == 0) return { status: 0, msg: "daily withdraw limit reached" };

  let data = await prisma.master.findFirst({
    where: {
      key: "walletWithdraw",
    },
  });
  if (amount < data.data1.min_withdraw) return { status: 0, msg: "withdraw amount should be greater than minimum withdraw amount" };

  let address = await user.Wallets.pzpEvmWallet;
  const { result } = await getEvmBalance(address);

  if (result.data.balance < amount || amount < 1) return { status: 0, msg: "insufficient balance" };

  let fees = await prisma.master.findFirst({
    where: {
      key: "walletWithdraw",
    },
  });
  console.log("fees", fees);

  let to_amount = amount - (amount * fees.data1.processing_fee) / 100;

  let history = await prisma.userWalletHistory.create({
    data: {
      user_id: user_id,
      from_amount: amount,
      from_currency: bank.currencies.pzp_core,
      operation: bank.operations.debit,
      transaction_type: bank.transactiontype.withdrawCore,
      transaction_hash: null,
      status: "pending",
      to_amount: to_amount,
      to_address: toAddress,
      to_currency: bank.currencies.pzp_core,
    },
  });

  let slug = numberToSlug(history.id, slugType.withdraw);
  return { status: 1, msg: { slug: slug } };
}

async function convertTicketsToPZP(ticketAmount) {
  const conversionRate = await prisma.master.findUnique({
    where: {
      key: "gemToPzp",
    },
  });

  const pzpAmount = ticketAmount / conversionRate.data2;

  return pzpAmount;
}

async function createUserWallet(user_id) {
  const user = await prisma.users.findUnique({
    where: {
      id: user_id,
    },
    include: {
      Wallets: true,
    },
  });

  // return existing evm wallet if already exist
  if (user.Wallets?.pzpEvmWallet) {
    await prisma.wallets.update({
      where: {
        id: user_id,
      },
      data: {
        isTonActive: false,
      },
    });
    return { address: user.Wallets.pzpEvmWallet };
  }

  const wallet = ethers.Wallet.createRandom();

  const address = wallet.address;
  const privateKey = encrypt(wallet.privateKey, process.env.EncryptionKey);

  await prisma.wallets.upsert({
    where: {
      id: user_id, // Unique identifier for checking the record's existence
    },
    update: {
      pzpEvmWallet: address,
      evmWalletPapi: privateKey,
      isTonActive: false, // Initial value for creation
    },
    create: {
      id: user_id, // Required for creating the new record
      pzpEvmWallet: address,
      evmWalletPapi: privateKey,
    },
  });

  return {
    address: address,
  };
}

async function checkSwapLimit(user_id, ticketAmount = 0) {
  //get the swap limit from master
  const sL = await prisma.master.findUnique({
    where: { key: "ticketSwapLimit" },
  });
  let swapLimit = sL.data2;
  console.log("swapLimit", swapLimit);
  //check if user has crossed the today's total swap limit or not from the user wallet history table
  const todayStart = startOfDay(new Date()); // Get today's start (midnight)
  const todayEnd = endOfDay(new Date()); // Get today's end (23:59:59)

  const swaped = await prisma.userWalletHistory.findMany({
    where: {
      user_id: user_id,
      transaction_type: "v2ToCore",
      createdAt: {
        gte: todayStart, // Greater than or equal to the start of the day
        lte: todayEnd, // Less than or equal to the end of the day
      },
    },
  });

  let totalSwapAmount = 0;
  swaped.forEach((element) => {
    if (element.user_id == user_id) totalSwapAmount += element.from_amount;
  });
  console.log("totalSwapAmount", totalSwapAmount);
  if (totalSwapAmount >= swapLimit || totalSwapAmount + ticketAmount > swapLimit) {
    return {
      status: 0,
      msg: "swap limit reached",
      availableLimit: swapLimit - totalSwapAmount,
    };
  }

  return { status: 1, availableLimit: swapLimit - totalSwapAmount };
}

async function checkWithdrawLimit(user_id, amount = 0) {
  //get the swap limit from master
  const wL = await prisma.master.findUnique({
    where: { key: "walletWithdraw" },
  });
  let withdrawLimit = wL.data1.day_limit;
  //check if user has crossed the today's total swap limit or not from the user wallet history table
  const todayStart = startOfDay(new Date()); // Get today's start (midnight)
  const todayEnd = endOfDay(new Date()); // Get today's end (23:59:59)

  const withdrawn = await prisma.userWalletHistory.findMany({
    where: {
      user_id: user_id,
      transaction_type: bank.transactiontype.withdrawCore,
      createdAt: {
        gte: todayStart, // Greater than or equal to the start of the day
        lte: todayEnd, // Less than or equal to the end of the day
      },
    },
  });

  let totalWithdrawAmount = 0;
  withdrawn.forEach((element) => {
    if (element.user_id == user_id) totalWithdrawAmount += element.from_amount;
  });

  if (totalWithdrawAmount >= withdrawLimit || totalWithdrawAmount + amount > withdrawLimit) {
    return {
      status: 0,
      msg: "withdraw limit reached",
      availableLimit: withdrawLimit - totalWithdrawAmount,
    };
  }

  return { status: 1, availableLimit: withdrawLimit - totalWithdrawAmount, global: wL.data1 };
}

async function deductEvmBalance(papi, amount, key, recieverAddress = null, type = null) {
  const myHeaders = new Headers();
  myHeaders.append("key", process.env.DeductBalance_Key);
  myHeaders.append("papi", await decrypt(papi, key));
  myHeaders.append("symbol", "pzp_core");
  myHeaders.append("Content-Type", "application/json");

  const raw = JSON.stringify({
    RecieverAddress: type == bank.transactiontype.withdrawCore ? recieverAddress : process.env.CoreContract_Address, // admin wallet
    Amount: amount,
  });

  const requestOptions = {
    method: "POST",
    headers: myHeaders,
    body: raw,
    redirect: "follow",
  };

  try {
    const response = await fetch(`${process.env.Blockpuri_BaseUrl}/api/DeductBalance`, requestOptions);

    if (!response.ok) {
      throw new Error(`Error: ${response}`);
    }

    const result = await response.json(); // Use `.json()` to parse JSON response directly
    return { status: 200, msg: result };
  } catch (error) {
    console.error("Fetch error: ", error);
    return {
      status: 500,
      msg: "An error occurred while deducting the balance.",
    };
  }
}

async function transferPzpReward(wallet, amount, key) {
  const myHeaders = new Headers();
  myHeaders.append("key", process.env.Blockpuri_Key);
  myHeaders.append("papi", decrypt(process.env.Block_papi, key));
  myHeaders.append("symbol", "pzp_core");
  myHeaders.append("Content-Type", "application/json");

  const raw = JSON.stringify({
    FunctionName: "RewardTransfer",
    Amount: amount,
    RecieverAddress: wallet,
  });

  const requestOptions = {
    method: "POST",
    headers: myHeaders,
    body: raw,
    redirect: "follow",
  };

  try {
    const response = await fetch(`${process.env.Blockpuri_BaseUrl}/api/escrowPZP`, requestOptions);

    if (!response.ok) {
      return { status: 500, msg: response.statusText };
    }
    const result = await response.json(); // Use `.json()` to parse JSON response directly
    return { status: 200, msg: result };
  } catch (error) {
    console.error("Fetch error: ", error);
    return {
      status: 500,
      msg: "An error occurred while calling PZP Reward Transfer.",
    };
  }
}

//

async function transferEvmNativeBalance(user, key, amount = 0.002) {
  const myHeaders = new Headers();
  myHeaders.append("key", process.env.Blockpuri_Key);
  myHeaders.append("papi", process.env.Blockpuri_Papi);
  myHeaders.append("symbol", "pzp_core");
  myHeaders.append("Content-Type", "application/json");

  console.log("process.env.Blockpuri_Key ", process.env.Blockpuri_Key);
  console.log("process.env.Block_papi ", process.env.Blockpuri_Papi);
  const raw = JSON.stringify({
    FunctionName: "TransferNative",
    Amount: amount,
    RecieverAddress: user.Wallets.pzpEvmWallet,
  });

  const requestOptions = {
    method: "POST",
    headers: myHeaders,
    body: raw,
    redirect: "follow",
  };

  try {
    const response = await fetch(`${process.env.Blockpuri_BaseUrl}/api/escrowPZP`, requestOptions);
    if (response.status == 500) {
      console.log("response", 500);
      return { status: 500, msg: response.statusText };
    }
    console.log("response", 200);

    const result = await response.json(); // Use `.json()` to parse JSON response directly
    return { status: 200, msg: result };
  } catch (error) {
    console.error("Fetch error: ", error);
    return {
      status: 500,
      msg: "An error occurred while transferring the native amount.",
    };
  }
}

async function getEvmBalance(address, chain = "pzp_core") {
  const myHeaders = new Headers();
  myHeaders.append("key", process.env.GetBalance_Key);
  myHeaders.append("walletaddress", address);
  myHeaders.append("symbol", chain);
  myHeaders.append("refresh", true);

  const requestOptions = {
    method: "POST",
    headers: myHeaders,
    redirect: "follow",
  };

  try {
    const response = await fetch(`${process.env.Blockpuri_BaseUrl}/api/getBalance`, requestOptions);

    if (!response.ok) {
      throw new Error(`Error: ${response.statusText}`);
    }

    return response.json(); // Use `.json()` to parse JSON response directly
  } catch (error) {
    throw new Error(error.message); // Handle the error appropriately
  }
}

export {
  convertTicketsToPZP,
  ticketConversion,
  createUserWallet,
  getEvmBalance,
  withdrawPzpCore,
  deductEvmBalance,
  transferEvmNativeBalance,
  checkSwapLimit,
  checkWithdrawLimit,
  transferPzpReward,
};

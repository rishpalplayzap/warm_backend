import express from "express";
import { UserMiddleware } from "../utility/tokenAuthService.js";
import * as bank from "../utility/walletService.js";
import prisma from "../prisma/db.js";
const router = express.Router();
import { validators, queryValidators } from "../middleware/validateResource/index.js";
import { makeResponse, statusCodes, responseMessages } from '../helpers/index.js';
const { SUCCESS, BAD_REQUEST } = statusCodes;
import { handleRequest } from "../helpers/requestHandler/asyncHandler.js";
import { handleAirdropReward } from "../utility/airdropServices.js";


router.get("/game/leaderboard", UserMiddleware, handleRequest(async function (req, res) {
  const now = new Date();
  const currentUserId = req.user.id; // Get current user ID from middleware

  // Get pagination params
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 20;
  const skip = (page - 1) * limit;

  // Fetch the currently active season
  const activeSeason = await prisma.airdropSeason.findFirst({
    where: {
      status: 0,
      start_time: { lte: now },
      end_time: { gte: now },
    },
  });

  if (!activeSeason) {
    return makeResponse(res, statusCodes.NOT_FOUND, false, "No active season found");
  }

  const dateFilter = {
    gte: activeSeason.start_time,
    lte: activeSeason.end_time,
  };

  // Get all user rewards for ranking
  const allUserRewards = await prisma.userGameRewardHistory.groupBy({
    by: ["userId"],
    _sum: { reward: true },
    where: { createdAt: dateFilter },
    orderBy: {
      _sum: { reward: "desc" },
    },
  });

  const total = allUserRewards.length;
  const totalPages = Math.ceil(total / limit);

  // Find current user's rank
  const currentUserRank = allUserRewards.findIndex(r => r.userId === currentUserId) + 1;
  const currentUserTotal = allUserRewards.find(r => r.userId === currentUserId)?._sum?.reward || 0;

  // Paginated leaderboard rewards
  const rewards = allUserRewards.slice(skip, skip + limit);

  const userIds = rewards.map((r) => r.userId);

  const users = await prisma.users.findMany({
    where: { id: { in: userIds } },
    select: {
      id: true,
      username: true,
      imageIndex: true,
    },
  });

  const userMap = Object.fromEntries(users.map(u => [u.id, u]));

  const leaderboard = rewards.map((r, index) => ({
    rank: skip + index + 1,
    userId: r.userId,
    username: userMap[r.userId]?.username || "Guest",
    imageIndex: userMap[r.userId]?.imageIndex || 0,
    totalReward: r._sum.reward || 0,
  }));

  const pagination = {
    total,
    page,
    limit,
    totalPages,
  };

  return makeResponse(res, statusCodes.SUCCESS, true, "Leaderboard fetched", {
    seasonName: activeSeason.name,
    seasonStart: activeSeason.start_time,
    seasonEnd: activeSeason.end_time,
    pagination,
    leaderboard,
    currentUser: {
      rank: currentUserRank,
      totalReward: currentUserTotal,
    },
  });
}));

router.get("/game/fame", UserMiddleware, handleRequest(async function (req, res) {
  const currentUserId = req.user.id; // Get current user ID from middleware

  // Get pagination params
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 20;
  const skip = (page - 1) * limit;

  // Get all user rewards for ranking
  const allUserRewards = await prisma.userGameRewardHistory.groupBy({
    by: ["userId"],
    _sum: { reward: true },
    orderBy: {
      _sum: { reward: "desc" },
    },
  });

  const total = allUserRewards.length;
  const totalPages = Math.ceil(total / limit);

  // Find current user's rank
  const currentUserRank = allUserRewards.findIndex(r => r.userId === currentUserId) + 1;
  const currentUserTotal = allUserRewards.find(r => r.userId === currentUserId)?._sum?.reward || 0;

  // Paginated leaderboard rewards
  const rewards = allUserRewards.slice(skip, skip + limit);

  const userIds = rewards.map((r) => r.userId);

  const users = await prisma.users.findMany({
    where: { id: { in: userIds } },
    select: {
      id: true,
      username: true,
      imageIndex: true,
    },
  });

  const userMap = Object.fromEntries(users.map(u => [u.id, u]));

  const leaderboard = rewards.map((r, index) => ({
    rank: skip + index + 1,
    userId: r.userId,
    username: userMap[r.userId]?.username || "Guest",
    imageIndex: userMap[r.userId]?.imageIndex || 0,
    totalReward: r._sum.reward || 0,
  }));

  const pagination = {
    total,
    page,
    limit,
    totalPages,
  };

  return makeResponse(res, statusCodes.SUCCESS, true, "Leaderboard fetched", {
    leaderboard,
    pagination,
    currentUser: {
      rank: currentUserRank,
      totalReward: currentUserTotal,
    },
  });
}));

// POST /game/play
router.post("/game/play", UserMiddleware, validators('GAME_PLAY'), handleRequest(async (req, res) => {

  let canWinReward = false;
  const gameData = await prisma.games.findUnique({ where: { id: req.body.gameId } })

  if (!gameData) {
    return makeResponse(res, BAD_REQUEST, false, `Game not available.`);
  }

  console.log("game", gameData);


  const userbalance = req.user[gameData.currencyType] || 0;



  const reward = gameData.rank1;

  // 1. Find active airdrop season
  const activeSeason = await prisma.airdropSeason.findFirst({
    where: {
      status: 0,
      start_time: { lte: new Date() },
      end_time: { gte: new Date() }
    }
  });

  if (activeSeason) {

    if (activeSeason.total_supply - (activeSeason.claimed + reward) >= 0) {

      canWinReward = true;
    }
  }

  if (gameData.entryFee > userbalance && gameData.currencyType !== 'free') {
    return makeResponse(res, BAD_REQUEST, false, `Insufficient balance for this game.`, { userbalance });
  }

  let room = await prisma.rooms.findFirst({
    where: {
      name: req.body.roomName,
      maxPlayers: req.body.maxPlayers,
    },
    orderBy: { createdAt: "asc" },
  });

  console.log("room", room);

  // Step 2: Count players in this room
  if (room) {
    const userCount = await prisma.userTournament.count({
      where: { roomId: room.id },
    });

    if (userCount >= req.body.maxPlayers) {
      return makeResponse(res, BAD_REQUEST, false, `Room already full`);
    }
  }

  console.log("room---", room);

  // Step 3: Create new room if needed
  if (!room) {
    room = await prisma.rooms.create({
      data: {
        name: req.body.roomName,
        gameId: gameData.id,
        entryFee: gameData.entryFee,
        freeEntry: canWinReward ? false : true,
        currencyType: gameData.currencyType,
        startTime: new Date(),
        maxPlayers: req.body.maxPlayers
      },
    });
  }

  // Step 4: Create UserTournament entry
  const existingTournament = await prisma.userTournament.findUnique({
    where: {
      userId_roomId: {
        userId: req.user.id,
        roomId: room.id,
      },
    },
  });

  let userTournament;

  if (existingTournament) {
    userTournament = existingTournament;
  } else {

    // Step 5: Create UserTournament entry
    userTournament = await prisma.userTournament.create({
      data: {
        userId: req.user.id,
        roomId: room.id,
        userName: req.user.username || "Player",
      },
    });


    // Step 6: Deduct entry fees from user wallet 

    if (canWinReward && gameData.currencyType !== 'free') {
      await bank.updateCurrency(
        req.user.id,
        gameData.entryFee,
        gameData.currencyType,
        "debit",
        bank.transactiontype.matchEntry
      );
    } else {

      await logActivity(
        req.user.id,
        "matchEntry",
        { message: "Users started playing free game ", amount: 0, },
        userTournament.id,
        null
      );
    }


  }


  return makeResponse(res, SUCCESS, true, responseMessages.ROOM_CREATED, {
    roomId: room.id,
    userTournamentId: userTournament.id,
    reamingSupply: activeSeason ? activeSeason.total_supply - (activeSeason?.claimed + reward) : 0,
    canWinReward: canWinReward > 0 ? true : false,
  });

}));


router.post("/game/finish", UserMiddleware, validators('GAME_FINISH'), handleRequest(async (req, res) => {
  const { gameId, roomId, tournamentId, rank } = req.body;
  const userId = req.user.id;
  let won = false;

  const tournament = await prisma.userTournament.findFirst({
    where: { userId, roomId },
  });

  if (!tournament && tournament?.id != tournamentId) {
    return makeResponse(res, BAD_REQUEST, false, responseMessages.TOURNAMNENT_NOT_FOUND, {})
  }

  const tournamentScore = await prisma.userTournamentScores.findFirst({
    where: {
      userId,
      userTournamentId: tournament.id
    },
    select: { scoreSubmit: true }
  });

  if (tournamentScore?.scoreSubmit) {
    return makeResponse(res, BAD_REQUEST, false, responseMessages.SCORE_ALREADY_SUBMIT, {})
  }

  const gameData = await prisma.games.findUnique({ where: { id: gameId } })

  if (!gameData) {
    return makeResponse(res, BAD_REQUEST, false, `Game not available.`);
  }

  // 1. Save game score
  await prisma.userTournamentScores.create({
    data: {
      userId,
      userTournamentId: tournament.id,
      // score: score,
      rank: rank,
      // scoreAry: [score], // or [] if not using
      // stats: {},         // can expand later
      scoreSubmit: true,
      timerStarted: true,
    },
  });

  if (rank == "rank1") {
    won = true
  }
  // 2. Update user games win,played records
  await prisma.users.update({
    where: { id: userId },
    data: {
      gamesPlayed: { increment: 1 },
      gamesWon: won ? { increment: 1 } : undefined,
    },
  });


  // // 3. Update tournament aggregate
  // await prisma.userTournament.update({
  //   where: { id: tournament.id },
  //   data: {
  //     rank: rank
  //     // score: score,
  //     // scoreAry: [score], // or [] if not using
  //   },
  // });

  // 4. Update room so that nobody join the same room while one player is out from game
  const updatedRoom = await prisma.rooms.update({
    where: { id: roomId },
    data: { released: true },
  });



  // 5. Update user wallet and add winning reward if won
  if (rank && gameData[rank]) {
    // check is user actually played this game
    // const userPlayed = await prisma.userTournament.count({
    //   where: {
    //     roomId
    //   }
    // });
    // if (userPlayed !== updatedRoom.maxPlayers) {
    //   return makeResponse(res, BAD_REQUEST, false, 'you are the only player in this game cannot win reward', {});
    // }



    const existingWinner = await prisma.userGameRewardHistory.findFirst({
      where: {
        gameId: gameData.id,
        roomId,
        rank
      }
    });

    if (existingWinner) {
      return makeResponse(res, BAD_REQUEST, false, 'reward already claimed by user', { existingWinner });
    }



    const reward = gameData[rank];
    const activeSeason = await prisma.airdropSeason.findFirst({
      where: {
        status: 0,
        start_time: { lte: new Date() },
        end_time: { gte: new Date() }
      },
      orderBy: { id: 'desc' }
    });
    if (!activeSeason) {
      console.warn(`⛔ No active airdrop season for user ${userId}`);
      return makeResponse(res, BAD_REQUEST, false, "No active airdrop season", {});
    }

    await prisma.userGameRewardHistory.create({
      data: {
        userId,
        gameId: gameData.id,
        roomId,
        reward,
        rank,
        currency: gameData.winningCurrencyType,
        reason: bank.transactiontype.gameWinReward,
        seasonId: activeSeason ? activeSeason.id : null,
      }
    });


    if (!updatedRoom.freeEntry) {

      const result = await handleAirdropReward({
        userId,
        winAmount: reward, // or reward * multiplier if any
      });

      // if (result === false) {
      //   canWinReward = false;
      // } else {
      //   console.log("result can claim reward", result);

      //   canWinReward = true;
      await bank.updateCurrency(userId, reward, gameData.winningCurrencyType, "credit", bank.transactiontype.gameWinReward);
      // }

      // credit to wallet

    }

  }

  return makeResponse(res, SUCCESS, true, responseMessages.GAME_COMPLETE)

}));


router.get("/game/result", UserMiddleware, queryValidators('GAME_RESULT'), handleRequest(async (req, res) => {
  const roomId = parseInt(req.query.roomId, 10);

  // 1. Fetch room details
  const room = await prisma.rooms.findUnique({
    where: { id: roomId },
    select: {
      id: true,
      gameId: true,
      currencyType: true,
      freeEntry: true,
      entryFee: true
    }
  });

  if (!room) {
    return makeResponse(res, BAD_REQUEST, false, responseMessages.ROOM_NOT_FOUND, {});
  }

  // 2. Fetch game configuration separately
  let gameConfig = null;
  if (room.gameId) {
    gameConfig = await prisma.games.findUnique({
      where: { id: room.gameId }
    });
  }

  // 3. Get tournaments for the room
  const tournaments = await prisma.userTournament.findMany({
    where: { roomId },
    select: { id: true, userId: true, userName: true }
  });

  if (!tournaments || tournaments.length === 0) {
    return makeResponse(res, BAD_REQUEST, false, responseMessages.TOURNAMNENT_NOT_FOUND, {});
  }

  const tournamentIds = tournaments.map(t => t.id);
  const userIds = tournaments.map(t => t.userId);

  // 4. Get user images
  const users = await prisma.users.findMany({
    where: { id: { in: userIds } },
    select: { id: true, imageIndex: true }
  });

  const userMap = new Map(users.map(user => [user.id, user]));

  // 5. Get tournament scores
  const scores = await prisma.userTournamentScores.findMany({
    where: {
      userTournamentId: { in: tournamentIds }
    },
    orderBy: { rank: 'asc' }
  });

  // 6. Build results with predefined rewards
  const results = scores.map(score => {
    const tournament = tournaments.find(t => t.id === score.userTournamentId);
    const user = userMap.get(tournament.userId);
    const reward = gameConfig[score.rank]
    return {
      userName: tournament.userName,
      rank: score.rank,
      imageIndex: user?.imageIndex || 0,
      currency: gameConfig?.winningCurrencyType || room.currencyType,
      reward: reward
    };
  });

  return makeResponse(res, SUCCESS, true, responseMessages.RECORD_FOUND, results);
}));


export default router;

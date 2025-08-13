import prisma from "../prisma/db.js"

export async function insertDefaults() {
  const masterDefaults = [
    {
      key: "referralShareText",
      data1: { text: "Let’s earn more together in upcoming Airdrop! 🎁 Get 50 Gems as welcome gift 💰 Join NOW to maximize your rewards" },
    },
    {
      key: "referral",
      data1: {
        virtual1: { referreeReward: 30, referrerReward: 100 }, referrerDailyRewardLimit : 2000
      }
    },
    {
      key: "airdropStats",
      data1: {
        totalCommunity : "140 M"
      }
    },
    {
      key: "ticketSwapFee",
      data2: "10",
    },
    {
      key: "joinReward",
      data1: {
        virtual1: 50,
        virtual2: 0
      }
    },
    {
      key: "gemToPzp",
      data2: "5"
    },
    {
      key: "admins",
      data1: {
        ids: []
      }
    },
    {
      key: "maintenance",
      data1: {
        data: {
          status: false
        }
      }
    },
    {
      key: "walletWithdraw",
      data1: {
        day_limit: 500,
        min_withdraw: 300,
        processing_fee: 5,
        withdraw_maintenance: false
      }
    },
    {
      key: "ticketSwapLimit",
      data2: "500"
    },
    {
      key: "ticketMinSwap",
      data2: "300"
    },
    {
      key: "DailyRewardValues",
      data1: {
        days: [
          { value: 25, currencyType: "virtual1" },
          { value: 50, currencyType: "virtual1" },
          { value: 75, currencyType: "virtual1" },
          { value: 100, currencyType: "virtual1" },
          { value: 150, currencyType: "virtual1" },
          { value: 200, currencyType: "virtual1" },
          { value: 300, currencyType: "virtual1" },
        ],
      }
    },
    {
      key: "spinInterval",
      data1: 12
    },
  ];

  // ✅ Insert Daily Tasks
  const dailyTasks = [
    {
      task_name: "Play & Win",
      task_desc: "Play games and earn $LUDY for each win. Higher stakes games offer bigger rewards!",
      reward: 0,
      reward_range: "10-50 $LUDY",
      currency_type: "virtual1",
      status: "Active",
      task_pfp: "https://cdn-icons-png.flaticon.com/512/919/919278.png", // Replace with actual icon if available
      task_redirect: "/games"
    },
    {
      task_name: "Invite Friends",
      task_desc: "Earn $LUDY for each friend who joins using your referral code and plays their first game.",
      reward: 100,
      reward_range: null,
      currency_type: "virtual1",
      status: "Active",
      task_pfp: "https://cdn-icons-png.flaticon.com/512/595/595067.png", // Replace with actual icon
      task_redirect: "/invite"
    },
    {
      task_name: "Spin the Wheel",
      task_desc: "Spin the wheel once daily for a chance to win $LUDY tokens and other rewards!",
      reward: 0,
      reward_range: "5-500 $LUDY",
      currency_type: "virtual1",
      status: "Active",
      task_pfp: "https://cdn-icons-png.flaticon.com/512/1038/1038205.png", // Replace with actual icon
      task_redirect: "/spin"
    },
    {
      task_name: "Login Bonus",
      task_desc: "Log in daily to earn $LUDY. Consecutive logins increase your rewards!",
      reward: 0,
      lastClaimDate: null,
      reward_range: "1-7 Days Streak",
      currency_type: "virtual1",
      status: "Active",
      task_pfp: "https://cdn-icons-png.flaticon.com/512/1828/1828884.png", // Replace with actual icon
      task_redirect: "/login-bonus"
    },
    {
      task_name: "Follow on X",
      task_desc: "Follow our official X account to earn a one-time reward of 100 $LUDY tokens.",
      reward: 100,
      reward_range: null,
      currency_type: "virtual1",
      status: "Active",
      task_pfp: "https://cdn.discordapp.com/attachments/1259807072975978560/1290548488895205376/twitter-x-icon.png",
      task_redirect: "https://x.com/LudoRoyale"
    },
    {
      task_name: "Join Telegram",
      task_desc: "Join our Telegram community to earn a one-time reward of 100 $LUDY tokens.",
      reward: 100,
      reward_range: null,
      currency_type: "virtual1",
      status: "Active",
      task_pfp: "https://cdn.discordapp.com/attachments/1259807072975978560/1290548437544337450/telegram-icon.png",
      task_redirect: "https://t.me/PlayZapOfficial"
    }
  ];

  const gameDefaults = [
    {
      gameName: "LudoRoyal",
      serverGameName: "",
      keyboardGameName: "",
      url: "",
      miniAppUrl: "",
      iMessage_Solo: "",
      entryFee: 0,
      currencyType: "free",
      winningCurrencyType: "virtual1",
      rank1: 250,
      rank2: 150,
      rank3: 50,
      rank4: 0,
    },
    {
      gameName: "LudoRoyal",
      serverGameName: "",
      keyboardGameName: "",
      url: "",
      miniAppUrl: "",
      iMessage_Solo: "",
      entryFee: 500,
      currencyType: "virtual1",
      winningCurrencyType: "virtual1",
      rank1: 1500,
      rank2: 500,
      rank3: 100,
      rank4: 0,
    },
    {
      gameName: "LudoRoyal",
      serverGameName: "",
      keyboardGameName: "",
      url: "",
      miniAppUrl: "",
      iMessage_Solo: "",
      entryFee: 2000,
      currencyType: "virtual1",
      winningCurrencyType: "virtual1",
      rank1: 6000,
      rank2: 2000,
      rank3: 400,
      rank4: 0,
    }
  ];

  // ✅ Insert Spin Wheel Defaults
  const spinWheelDefaults = [
    {
      name: "1",
      is_disabled: false,
      perc: 50,
      virtual1: 50,
      virtual2: 0
    },
    {
      name: "2",
      is_disabled: false,
      perc: 30,
      virtual1: 100,
      virtual2: 0
    },
    {
      name: "3",
      is_disabled: false,
      perc: 8,
      virtual1: 200,
      virtual2: 0
    },
    {
      name: "4",
      is_disabled: false,
      perc: 6,
      virtual1: 500,
      virtual2: 0
    },
    {
      name: "5",
      is_disabled: false,
      perc: 3.50,
      virtual1: 750,
      virtual2: 0
    },
    {
      name: "6",
      is_disabled: false,
      perc: 1.75,
      virtual1: 1000,
      virtual2: 0
    },
    {
      name: "7",
      is_disabled: false,
      perc: 0.50,
      virtual1: 1500,
      virtual2: 0
    },
    {
      name: "8",
      is_disabled: false,
      perc: 0.25,
      virtual1: 2000,
      virtual2: 0
    }
  ];


   // ✅ Insert Airdrop Season Defaults
 const airdropSeasonDefaults = [
  {
    name: "Season 1",
    total_supply: 50000000,
    claimed: 0,
    start_time: "2025-09-01T00:00:00.000Z",
    end_time: "2025-09-30T00:00:00.000Z",
    status: 1
  },
  {
    name: "Season 2",
    total_supply: 100000000,
    claimed: 0,
    start_time: "2025-10-01T00:00:00.000Z",
    end_time: "2025-10-31T00:00:00.000Z",
    status: 1
  },
  {
    name: "Season 3",
    total_supply: 150000000,
    claimed: 0,
    start_time: "2025-11-01T00:00:00.000Z",
    end_time: "2025-11-30T00:00:00.000Z",
    status: 1
  },
  {
    name: "Season 4",
    total_supply: 200000000,
    claimed: 0,
    start_time: "2025-12-01T00:00:00.000Z",
    end_time: "2025-12-31T00:00:00.000Z",
    status: 1
  }
];


  for (const item of masterDefaults) {
    const existing = await prisma.master.findUnique({
      where: { key: item.key }
    });

    // Only insert if the record doesn't exist
    if (!existing) {
      await prisma.master.create({
        data: item
      });
    }
  }

  for (const task of dailyTasks) {
    const exists = await prisma.dailyTasksValues.findFirst({
      where: {
        task_name: task.task_name,
      }
    });

    if (!exists) {
      await prisma.dailyTasksValues.create({
        data: task
      });
    }
  }

  for (const wheel of spinWheelDefaults) {
    const exists = await prisma.spin_wheels.findFirst({
      where: {
        name: wheel.name
      }
    });

    if (!exists) {
      await prisma.spin_wheels.create({
        data: wheel
      });
    }
  }


  for (const game of gameDefaults) {
    const exists = await prisma.games.findFirst({
      where: {
        entryFee: game.entryFee,
        currencyType: game.currencyType,
        winningCurrencyType: game.winningCurrencyType,
      },
    });

    if (!exists) {
      await prisma.games.create({
        data: game,
      });
    }
  }

    for (const season of airdropSeasonDefaults) {
    const exists = await prisma.airdropSeason.findFirst({
      where: {
        name: season.name
      }
    });

    if (!exists) {
      await prisma.airdropSeason.create({
        data: season
      });
    }
  }

  console.log("✅ Default master records ensured.");
}

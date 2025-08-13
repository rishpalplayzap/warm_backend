import Joi from "joi";

import { LOGIN_TYPE, SOCIAL_LOGIN_TYPE, GAME_ENTRY_TYPE, CURRENCY_TYPE, STATUS, RANKS, USER_ROLE  } from "../../utility/enums.js";

// Validation Cases
export const validationSchema = (action) => {
  switch (action) {

    case "USER_SIGNUP": {
      return {
        loginType: Joi.string().required().valid(...LOGIN_TYPE),
        socialId: Joi.string().required(),
        referralCode: Joi.string().optional(),
      };
    }

    case "SOCIAL_LOGIN": {
      return {
        loginType: Joi.string().required().valid(...SOCIAL_LOGIN_TYPE),
        socialId: Joi.string().required(),
      };
    }

    case "USER_UPDATE": {
      return {
        imageIndex: Joi.number().integer().min(0).max(25).optional(),
        username: Joi.string().optional(),
      };
    }


    case "ADMIN_LOGIN": {
      return {
        password: Joi.string().required(),
        email: Joi.string().required()
      };
    }

    case "SETUP_2FA": {
      return {
        email: Joi.string().required(),
        otp: Joi.string().required(),
        secret: Joi.string().required()
      };
    }

    

    case "GAME_START": {
      return {
        gameName: Joi.string().required(),
        maxPlayers: Joi.number().integer().min(2).max(4).required()
      };
    }

    
    case "GAME_PLAY": {
      return {
        roomName: Joi.string().required(),
        maxPlayers: Joi.number().integer().min(2).max(4).required(),
        gameId: Joi.number().required()
      };
    }

    case "GAME_COMPLETE": {
      return {
        gameName: Joi.string().required(),
        roomId: Joi.number().required(),
        tournamentId: Joi.number().required(),
        score: Joi.number().required(),
        won: Joi.boolean().required(),
      };
    }

    

    case "GAME_FINISH": {
      return {
        gameId: Joi.number().required(),
        roomId: Joi.number().required(),
        tournamentId: Joi.number().required(),
        rank: Joi.string().required().valid(...RANKS),

      };
    }


    case "GAME_RESULT": {
      return {
        roomId: Joi.number().required()
      };
    }


    case "COMPLETE_TASK": {
      return {
        taskId: Joi.number().required()
      };
    }

    case "ADD_SEASON": {
      return {
        name: Joi.string().required(),
        total_supply: Joi.number().required(),
        status: Joi.number().required(),
        start_time: Joi.string().required(),
        end_time: Joi.string().required(),
      };
    }
    case "UPDATE_SEASON": {
      return {
        name: Joi.string().optional(),
        total_supply: Joi.number().optional(),
        status: Joi.number().optional(),
        start_time: Joi.string().optional(),
        end_time: Joi.string().optional(),
      };
    }


    case "SETTING_JOIN_REWARD": {
      return Joi.object({
        virtual1: Joi.number().min(0).required(),
        virtual2: Joi.number().min(0).required()
      }).strict();
    }
    case "SETTING_GEM_TO_PZP":{
      return Joi.number().required();
    }
    
    case "SETTING_ADMINS":{
      return Joi.object({
        ids: Joi.array().items(Joi.number().integer().positive()).required()
      }).strict();
    }
    
    case "SETTING_MAINTENANCE":{
      return Joi.object({
        data: Joi.object({
          status: Joi.boolean().required()
        }).required()
      }).strict();
    }
    
    case "SETTING_WALLET_WITHDRAW":{
      return Joi.object({
        day_limit: Joi.number().min(0).required(),
        min_withdraw: Joi.number().min(0).required(),
        processing_fee: Joi.number().min(0).max(100).required(),
        withdraw_maintenance: Joi.boolean().required()
      }).strict();
    }
    
    case "SETTING_TICKET_SWAP_LIMIT":{
      return Joi.string().pattern(/^\d+$/).required();
    }
    
    case "SETTING_TICKET_MIN_SWAP":{
      return Joi.string().pattern(/^\d+$/).required();
    }
    
    case "SETTING_DAILY_REWARD_VALUES":{
      return Joi.object({
        days: Joi.array().items(
          Joi.object({
            value: Joi.number().min(0).required(),
            currencyType: Joi.string().required()
          })
        ).required()
      }).strict();
    }
    
    case "SETTING_REFERRAL_SHARE_TEXT":{
      return Joi.object({
        text: Joi.string().min(10).required()
      }).strict();
    }
    
    case "SETTING_REFERRAL": {
      return Joi.object({
        referrerDailyRewardLimit: Joi.number().min(0).required()
      })
      .pattern(
        Joi.string().invalid("referrerDailyRewardLimit"),
        Joi.object({
          referreeReward: Joi.number().min(0).required(),
          referrerReward: Joi.number().min(0).required()
        }).strict()
      );
    }

    
    case "SETTING_TICKET_SWAP_FEE":{
      return Joi.number().required();
    }
    case "ADD_GAME": {
  return {
        gameName: Joi.string().required().valid('LudoRoyal'),
        serverGameName: Joi.string().allow(null).optional(),
        keyboardGameName: Joi.string().allow(null).optional(),
        url: Joi.string().allow(null).optional(),
        miniAppUrl: Joi.string().allow(null).optional(),
        iMessage_Solo: Joi.string().allow(null).optional(),
        entryFee: Joi.number().required(),
        currencyType: Joi.string().required().valid(...GAME_ENTRY_TYPE),
        winningCurrencyType: Joi.string().required().valid(...CURRENCY_TYPE),
        rank1: Joi.number().required(),
        rank2: Joi.number().required(),
        rank3: Joi.number().required(),
        rank4: Joi.number().required(),
      };

    }
     case "ADD_SPINNER": {
      return {
        name: Joi.string().required(),
        is_disabled: Joi.boolean().optional(),
        perc: Joi.number().required(),
        virtual1: Joi.number().required(),
        virtual2: Joi.number().required(),
      };
    }
     case "UPDATE_SPINNER": {
      return {
        name: Joi.string().optional(),
        is_disabled: Joi.boolean().optional(),
        perc: Joi.number().optional(),
        virtual1: Joi.number().optional(),
        virtual2: Joi.number().optional(),
      };
    }

    case "UPDATE_INTERVAL": {
      return {
        hour: Joi.number().min(0).max(24).required(),
      };
    }
    case "UPDATE_ADDITIONAL_SUPPLY": {
      return {
        additionalSupply: Joi.string().required(),
      };
    }

     case "EARN_LUDY": {
      return {
        task_name: Joi.string().required(),
        task_desc: Joi.string().allow(null).optional(),
        reward: Joi.number().allow(null).optional(),
        reward_range: Joi.string().allow(null).optional(),
        currency_type: Joi.string().required().valid(...CURRENCY_TYPE),
        status: Joi.string().required().valid(...STATUS),
        task_pfp: Joi.string().allow(null).optional(),
        task_redirect: Joi.string().allow(null).optional()
      };
    }
     case "UPDATE_EARN_LUDY": {
      return {
        task_name: Joi.string().required(),
        task_desc: Joi.string().allow(null).optional(),
        reward: Joi.number().allow(null).optional(),
        reward_range: Joi.string().allow(null).optional(),
        currency_type: Joi.string().required().valid(...CURRENCY_TYPE),
        status: Joi.string().required().valid(...STATUS),
        task_pfp: Joi.string().allow(null).optional(),
        task_redirect: Joi.string().allow(null).optional()
      };
    }

    case "UPDATE_USER": {
      return {
        username: Joi.string().optional(),
        loginType: Joi.string().optional().valid(...LOGIN_TYPE),
        role: Joi.string().optional().valid(...USER_ROLE),
        status: Joi.number().optional(),
      };
    }

    

  }
  return {};
};


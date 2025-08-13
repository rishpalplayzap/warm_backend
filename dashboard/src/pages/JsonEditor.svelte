<script>
  import Joi from 'joi'

  export let value
  export let onSave

  let stringValue = JSON.stringify(value, null, 2)
  let error = null
  let isSaving = false

  // Enhanced schemas with better error messages
  const schemas = {
    joinReward: Joi.object({
      virtual1: Joi.number()
        .min(0)
        .required()
        .messages({ 'number.base': 'virtual1 must be a number' }),
      virtual2: Joi.number()
        .min(0)
        .required()
        .messages({ 'number.base': 'virtual2 must be a number' }),
    })
      .strict()
      .messages({
        'object.unknown': 'Invalid field: {#label}',
        'object.base': 'Must be an object with virtual1 and virtual2',
      }),

    referral: Joi.object({
      referrerDailyRewardLimit: Joi.number()
        .min(0)
        .required()
        .messages({ 'number.base': 'referrerDailyRewardLimit must be a number' }),

      virtual1: Joi.object({
        referreeReward: Joi.number()
          .min(0)
          .required()
          .messages({ 'number.base': 'Referree reward must be a number' }),
        referrerReward: Joi.number()
          .min(0)
          .required()
          .messages({ 'number.base': 'Referrer reward must be a number' }),
      })
        .strict()
        .messages({
          'object.unknown': 'Invalid field in virtual1',
          'object.base': 'virtual1 must have referreeReward and referrerReward',
        }),
    })
      .strict()
      .messages({
        'object.unknown': 'Invalid field: {#label}',
        'object.base': 'Must be an object with currencies and referrerDailyRewardLimit',
      }),

    // referral: Joi.object().pattern(
    //   Joi.string().valid('virtual1', 'virtual2') // Only allow these keys
    //     .messages({'any.only': 'Only virtual1 and virtual2 currencies allowed'}),
    //   Joi.object({
    //     referreeReward: Joi.number().min(0).required()
    //       .messages({'number.base': 'Referree reward must be a number'}),
    //     referrerReward: Joi.number().min(0).required()
    //       .messages({'number.base': 'Referrer reward must be a number'})
    //   }).strict().messages({
    //     'object.unknown': 'Invalid field in referral: {#label}',
    //     'object.base': 'Each currency must have referreeReward and referrerReward'
    //   })
    // ).messages({
    //   'object.base': 'Must be an object with currency keys'
    // })
  }

  const validate = () => {
    try {
      const parsed = JSON.parse(stringValue)
      error = null

      // Determine which schema to use based on the structure
      let schemaToUse
      if (typeof parsed.virtual1 === 'number' && typeof parsed.virtual2 === 'number') {
        schemaToUse = schemas.joinReward
      } else if (typeof parsed.virtual1 === 'object' || typeof parsed.virtual2 === 'object') {
        schemaToUse = schemas.referral
      } else {
        error = 'Invalid structure - must be either join rewards or referral format'
        return { valid: false }
      }

      const { error: validationError } = schemaToUse.validate(parsed, {
        allowUnknown: false,
        abortEarly: false,
      })

      if (validationError) {
        error = validationError.details.map((d) => d.message).join(', ')
        return { valid: false }
      }

      return { valid: true, value: parsed }
    } catch (e) {
      error = 'Invalid JSON format'
      return { valid: false }
    }
  }

  const handleInput = () => {
    // Clear error when user starts typing
    if (error) error = null
  }

  const handleSave = async () => {
    const validation = validate()
    if (!validation.valid) return

    isSaving = true
    try {
      await onSave(validation.value)
      error = null
    } catch (err) {
      error = err.message || 'Failed to save'
    } finally {
      isSaving = false
    }
  }
</script>

<div class="json-editor">
  <textarea
    bind:value={stringValue}
    on:input={handleInput}
    on:blur={validate}
    class:invalid={error}
    rows={10}
    disabled={isSaving}
  ></textarea>

  {#if error}
    <div class="error">{error}</div>
  {/if}

  <button on:click={handleSave} disabled={isSaving || error}>
    {isSaving ? 'Saving...' : 'Save'}
  </button>
</div>

<style>
  .json-editor {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  textarea {
    width: 100%;
    font-family: monospace;
    padding: 8px;
    border: 1px solid #ccc;
    border-radius: 4px;
    min-height: 100px;
  }

  .invalid {
    border-color: red;
  }

  .error {
    color: red;
    font-size: 0.8rem;
  }

  button {
    align-self: flex-end;
    padding: 6px 12px;
    background: #4caf50;
    color: white;
    border: none;
    border-radius: 4px;
    cursor: pointer;
  }

  button:hover:not(:disabled) {
    background: #45a049;
  }

  button:disabled {
    background: #cccccc;
    cursor: not-allowed;
  }
</style>

<script lang="ts">
  import { Button } from '#components/ui/button/index.ts'
  import { onDestroy } from 'svelte'

  import { getOrderContext } from './context'
  import type { Product } from './order-state.svelte'
  import { inputClasses } from '#components/ui/input/input.svelte'
  import { cn } from '#lib/utils.ts'

  const ctx = getOrderContext()

  const sizes = {
    md: { container: 'h-10 text-base', button: 'size-10 rounded-xl', icon: 'size-4' },
    lg: { container: 'h-12 text-lg', button: 'size-12 rounded-xl', icon: 'size-5' },
  }

  type Props = {
    productId: Product['id']
    size?: keyof typeof sizes
    class?: string
    maxPerCustomer: number
    stock: number
  }
  let { productId, size = 'lg', class: className, maxPerCustomer, stock }: Props = $props()
  let count = $derived(ctx.getProductCount(productId))
  const max = $derived(Math.min(stock, maxPerCustomer))
  const counterId = $props.id()
  let limitMessage = $state('')
  let limitMessageTimeout: ReturnType<typeof setTimeout> | undefined

  function hideLimitMessage() {
    if (limitMessageTimeout !== undefined) {
      clearTimeout(limitMessageTimeout)
      limitMessageTimeout = undefined
    }
    limitMessage = ''
  }

  function showLimitMessage(requested: number) {
    if (requested <= max) {
      hideLimitMessage()
      return
    }

    if (stock <= 0) {
      limitMessage = 'Lagret är slut, så produkten kan inte beställas just nu.'
    } else if (maxPerCustomer <= 0) {
      limitMessage = 'Produkten kan inte beställas just nu.'
    } else if (stock < maxPerCustomer) {
      limitMessage = `Det finns bara ${stock} kvar i lager.`
    } else {
      limitMessage = `Du kan högst beställa ${maxPerCustomer} av denna produkt.`
    }

    if (limitMessageTimeout !== undefined) clearTimeout(limitMessageTimeout)
    limitMessageTimeout = setTimeout(() => {
      limitMessage = ''
      limitMessageTimeout = undefined
    }, 4000)
  }

  onDestroy(hideLimitMessage)
</script>

<div
  class={[
    'relative flex w-full items-stretch justify-between gap-1 rounded-md text-center outline-1 outline-black',
    sizes[size].container,
    className,
  ]}
>
  {#if limitMessage}
    <div
      id={`${counterId}-limit`}
      class="pointer-events-none absolute right-0 bottom-full z-50 mb-2 w-64 max-w-[calc(100vw-2rem)] rounded-md bg-orange-500 px-3 py-2 text-left text-sm font-medium text-white shadow-lg sm:w-80 dark:bg-orange-600"
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      {limitMessage}
    </div>
  {/if}
  <Button
    size="icon"
    class={sizes[size].button}
    onclick={() => ctx.removeProduct(productId, 1)}
    aria-label="Ta bort 1"
  >
    <span class="i-[lucide--minus] {sizes[size].icon}"></span>
  </Button>
  <label class="sr-only" for={counterId}>Ändra antal produkter</label>
  <input
    id={counterId}
    type="number"
    min="0"
    {max}
    aria-describedby={limitMessage ? `${counterId}-limit` : undefined}
    onfocusin={(event) => event.currentTarget.select()}
    value={count}
    onbeforeinput={(event) => {
      // Only allow entering numeric values when using the keyboard
      if (event.data && Number.isNaN(parseInt(event.data, 10))) {
        event.preventDefault()
      }
    }}
    oninput={(event) => {
      const val = parseInt(event.currentTarget.value, 10)

      // 1) Only update state for numeric values to allow clearing
      //    the input with the keyboard and then typing something else.
      // 2) Delay updating the state until the input loses focus if the value is 0
      //    This prevents accidentally removing the last item when decreasing
      //    the amount with the down arrow key.
      if (Number.isInteger(val)) {
        showLimitMessage(val)
        if (val !== 0) {
          // Cap to the max value
          ctx.setProductCount(productId, val > max ? max : val)
        }
      }
    }}
    onblur={(event) => {
      const val = parseInt(event.currentTarget.value, 10)

      // Revert to the current value if no new numeric value was entered.
      // This prevents accidentally removing the item by moving focus away from the input.
      if (event.currentTarget.value === '') {
        event.currentTarget.value = count.toString()
      } else if (event.currentTarget.value === '0') {
        // Only set the count to 0 when leaving the input
        ctx.setProductCount(productId, val)
      }

      // Cap to the max value if a higher value was entered
      if (val > max) {
        showLimitMessage(val)
        ctx.setProductCount(productId, max)
        event.currentTarget.value = max.toString()
      }
    }}
    class={cn([inputClasses, 'reset-style h-full border-0 p-0 text-center text-base! shadow-none'])}
  />
  <Button
    size="icon"
    class={sizes[size].button}
    disabled={count >= max}
    aria-disabled={count >= max}
    onclick={() => ctx.addProduct(productId, 1)}
    aria-label="Lägg till 1"
  >
    <span class="i-[lucide--plus] {sizes[size].icon}"></span>
  </Button>
</div>

<style>
  .reset-style {
    appearance: textfield;
  }

  .reset-style::-webkit-outer-spin-button,
  .reset-style::-webkit-inner-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }
</style>

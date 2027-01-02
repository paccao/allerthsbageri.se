import { z } from 'zod'
// import { PersistedState } from 'runed'
import type { ConfirmDialogState } from './confirm-dialog.svelte'

import { weekdayAndDate } from '#lib/datetime.ts'
import { browser } from '$app/env'
import { goto } from '$app/navigation'
import { tick } from 'svelte'
import { createOrder } from '#lib/data/order.remote.ts'
import { ok, err, type Result } from '#lib/result.ts'
import { getPickupOccasionsWithDetails } from '#lib/data/pickup-occasion.remote.ts'

const customerSchema = z.object({
  name: z.string().trim(),
  email: z.email().trim(),
  phone: z.e164(),
})

export type PickupOccasion = Awaited<ReturnType<typeof getPickupOccasionsWithDetails>>[number]
export type Product = PickupOccasion['products'][number]

export type Order = { pickupOccasionId: number | null; items: Record<Product['id'], number> }

const orderedSteps = [
  { id: 'varor', title: 'Välj upphämtningstillfälle och produkter' },

  { id: 'order', title: 'Bekräfta beställning', nextButtonLabel: 'Beställ' },
  { id: 'tack', title: 'Tack för din beställning!' },
] as const

const defaultStepId = orderedSteps[0].id

export type StepId = (typeof orderedSteps)[number]['id']

type Step = { id: StepId; title: string; nextButtonLabel?: string }

const steps = orderedSteps.reduce(
  (acc, step) => {
    acc[step.id as StepId] = step
    return acc
  },
  {} as Record<StepId, Step>,
)

function getConfirmDialogTexts(next: PickupOccasion) {
  return {
    title: `Vill du byta upphämtningstillfälle till ${weekdayAndDate.format(next.pickupStart).replace('.', '')}?`,
    description: `Om du vill ha produkter från flera upphämtningstillfällen så är du varmt välkommen att göra flera separata beställningar.`,
  }
}

function clearHash() {
  // Ensure SvelteKit router is initialized.
  tick().then(() => {
    goto(window.location.pathname + window.location.search, { shallow: true, replace: true })
  })
}

export class OrderState {
  // TODO: Investigate why the persisted state doesn't work as expected
  // Check out the branch https://github.com/paccao/allerthsbageri.se/tree/fix/persisted-order-state
  // for a potential workaround by using a custom implementation for persisting the state
  // Alternatively, we could store the order state in a cookie to allow server side rendering. That would prevent the initial flash of the wrong state
  // though this only matters when server side rendering after a page refresh, before the client has been hydrated and read localStorage.
  //
  // #order = new PersistedState<Order>('order', {
  //   pickupOccasionId: null,
  //   items: {},
  // })
  // #customer = new PersistedState('customer', {
  //   name: '',
  //   email: '',
  //   phone: '',
  // })
  //
  // NOTE: These state runes use an additional `current` property to allow minimal code changes between persisted and memory state
  // The data could be moved to the root of each object instead.
  // Though, we will need to use `current` for persisted state in the future.
  #order = $state<{ current: Order }>({ current: { pickupOccasionId: null, items: {} } })
  #customer = $state({
    current: { name: 'Någon Testar', email: 'nagon@testar.se', phone: '+46701234567' },
  })

  #isSubmitting = $state(false)
  #isDelayed = $state(false)

  /** A boolean indicating if the order is being submitted */
  get isSubmitting() {
    return this.#isSubmitting
  }
  /** A boolean indicating if the order submission is delayed. Useful to show loading states */
  get isDelayed() {
    return this.#isDelayed
  }

  createdOrder = $state<Awaited<ReturnType<typeof createOrder>>>()

  /**
   * If set, a confirmation dialog will be shown to prompt the user
   * before proceeding with actions that otherwise might cause data loss.
   *
   * This approachs allows the UI to be rendered declaratively,
   * separate from the state management.
   */
  #confirmDialog: ConfirmDialogState | null = $state(null)

  get order() {
    return this.#order.current
  }

  get customer() {
    return this.#customer.current
  }

  get confirmDialog() {
    return this.#confirmDialog
  }

  pickupOccasions: PickupOccasion[] = $state([])
  /** Currently selected pickupOccasion */
  pickupOccasion?: PickupOccasion = $derived(
    this.pickupOccasions.find(({ id }) => id === this.#order.current.pickupOccasionId),
  )

  #validators: Record<StepId, () => boolean> = {
    varor: () =>
      Number.isInteger(this.order.pickupOccasionId) &&
      Object.values(this.order.items).some((amount) => amount > 0),
    // TODO: We could change the validatedSteps to store errors which could be shown in the UI
    // This way, we could still detect which steps are valid by checking they don't have any errors
    order: () => {
      return customerSchema.safeParse(this.customer).success
    },
    tack: () => true,
  }

  visibleSteps = orderedSteps.slice(0, -1)

  /** Stores a boolean for each step, indicating which steps are valid */
  #validatedSteps = $derived(orderedSteps.map(({ id }) => this.#validators[id]()))
  /** Maps stepIds to a boolean, indicating which steps are enabled */
  #enabledSteps = $derived(
    orderedSteps.reduce(
      (enabledSteps, step) => {
        enabledSteps[step.id] = this.#isStepEnabled(step.id)
        return enabledSteps
      },
      {} as Record<StepId, boolean>,
    ),
  )

  stepId = $state(this.getStepIdFromHash(browser ? window.location.hash : ''))
  step = $derived(steps[this.stepId])
  stepIndex = $derived(orderedSteps.findIndex(({ id }) => id === this.stepId))
  prevStepId = $derived(orderedSteps[this.stepIndex - 1]?.id)
  nextStepId = $derived(orderedSteps[this.stepIndex + 1]?.id)
  isLastStep = $derived(this.stepId === orderedSteps.at(-1)!.id)
  canSubmitOrder = $derived(
    !this.#isSubmitting && this.stepId === 'order' && this.#enabledSteps.tack,
  )

  async init() {
    this.pickupOccasions = await getPickupOccasionsWithDetails()
  }

  getStepIdFromHash(hash: string) {
    // Ensure the stepId is valid and that all previous steps have been completed
    const id = steps[hash.slice(1) as StepId]?.id
    if (id && this.#enabledSteps[id]) {
      return id
    }
    // Don't show a hash for the default stepId
    if (browser) clearHash()
    return defaultStepId
  }

  setStepIdFromHash(hash: string) {
    this.stepId = this.getStepIdFromHash(hash)
  }

  /**
   * Ensure all steps up until the given stepId are valid.
   *
   * @param id stepId to navigate to.
   * @returns whether or not it's possible to navigate to the given stepId.
   */
  #isStepEnabled(id: StepId) {
    for (let i = 0; i < orderedSteps.length; i++) {
      // When we find the given step id, we can be sure that all previous steps are valid.
      // If we have reached the desired step, we don't need to validate either this step or any later steps.
      // This way, we always enable the first step, and potentially also one more step that still needs to be completed.
      if (orderedSteps[i]!.id === id) {
        return true
      }

      // Abort as soon as we find a step that is not yet valid.
      // By returning false, we disable all the following steps.
      if (!this.#validatedSteps[i]) return false
    }

    throw new Error(`Failed step validation for stepId ${id}`)
  }

  canNavigateToStep(id: StepId) {
    return this.#enabledSteps[id]
  }

  #selectPickupOccasion(id: PickupOccasion['id']) {
    this.#order.current.items = {}
    this.#order.current.pickupOccasionId = id
  }

  selectPickupOccasion(id: PickupOccasion['id']) {
    if (this.#order.current.pickupOccasionId === id) return

    if (this.hasSelectedProducts()) {
      this.#confirmDialog = {
        ...getConfirmDialogTexts(this.pickupOccasions.find((p) => p.id === id)!),
        onResult: (confirmed) => {
          if (confirmed) {
            this.#selectPickupOccasion(id)
          }
          this.#confirmDialog = null
        },
      }
    } else {
      this.#selectPickupOccasion(id)
    }
  }

  hasSelectedProducts() {
    return Object.values(this.#order.current.items).some((count) => count > 0)
  }

  getProductCount(id: Product['id']) {
    return this.#order.current.items[id] ?? 0
  }

  setProductCount(id: Product['id'], count: number) {
    this.#order.current.items[id] = count
  }

  #findProduct(id: Product['id']) {
    for (const pickup of this.pickupOccasions) {
      const product = pickup.products.find((product) => product.id === id)
      if (product) return { pickup, product }
    }
  }

  #canAddProduct(product: Product, count: number) {
    if (count <= 0) return false
    const max = Math.min(product.stock, product.maxPerCustomer)
    return this.getProductCount(product.id) + count <= max
  }

  addProduct(id: Product['id'], count: number) {
    const result = this.#findProduct(id)
    if (!result || !this.#canAddProduct(result.product, count)) return
    this.#order.current.items[id] = (this.#order.current.items[id] ?? 0) + count
  }

  /**
   * Let the user confirm before adding a product if it's connected to another pickup occasion.
   * Useful to prevent data loss.
   */
  addProductAfterConfirmation(id: Product['id'], count: number) {
    const result = this.#findProduct(id)
    if (!result) throw new Error('Invalid product ID: ' + id)
    const { pickup, product } = result

    if (!this.#canAddProduct(product, count)) return

    if (this.pickupOccasion?.id === pickup.id) {
      this.addProduct(id, count)
      return
    }

    if (this.hasSelectedProducts()) {
      this.#confirmDialog = {
        ...getConfirmDialogTexts(pickup),
        onResult: (confirmed) => {
          if (confirmed) {
            this.#selectPickupOccasion(pickup.id)
            this.addProduct(id, count)
          }
          this.#confirmDialog = null
        },
      }
      return
    }

    this.#selectPickupOccasion(pickup.id)
    this.addProduct(id, count)
  }

  removeProduct(id: Product['id'], count: number) {
    const newCount = (this.#order.current.items[id] ?? 0) - count

    if (newCount > 0) {
      this.#order.current.items[id] = newCount
    } else {
      this.#order.current.items[id] = 0
    }
  }

  async submitOrder(): Promise<Result<Awaited<ReturnType<typeof createOrder>>, Error>> {
    // TODO: Add integration test to ensure clicking multiple times will only create one order
    this.#isSubmitting = true
    const timeout = setTimeout(() => {
      this.#isDelayed = true
    }, 1000)
    return createOrder({
      orderItems: Object.entries(this.order.items)
        .filter(([, count]) => count > 0)
        .map(([productId, count]) => ({ productId: parseInt(productId), count })),
      customer: this.customer,
      pickupOccasionId: this.order.pickupOccasionId!,
    })
      .then((order) => {
        this.createdOrder = order
        return ok(order)
      })
      .catch((error) => err(error))
      .finally(() => {
        clearTimeout(timeout)
        this.#isSubmitting = false
        this.#isDelayed = false
      })
  }
}

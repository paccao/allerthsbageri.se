<script lang="ts">
  import { onDestroy, onMount } from 'svelte'
  import intlTelInput, { type Iti, type ValidationError } from 'intl-tel-input'
  import 'intl-tel-input/dist/css/intlTelInput.css'
  // @ts-expect-error The module exists in intl-tel-input@29.1.2, but the type definition is wrong
  import sv from 'intl-tel-input/locale/sv'
  import type { ClassValue, HTMLInputAttributes } from 'svelte/elements'
  import { cn } from '#lib/utils.ts'

  const EUROPEAN_COUNTRIES: NonNullable<
    Parameters<typeof intlTelInput>[1]
  >['onlyCountries'] = [
    'al',
    'ad',
    'at',
    'by',
    'be',
    'ba',
    'bg',
    'hr',
    'cz',
    'dk',
    'ee',
    'fo',
    'fi',
    'fr',
    'de',
    'gi',
    'gr',
    'va',
    'hu',
    'is',
    'ie',
    'it',
    'lv',
    'li',
    'lt',
    'lu',
    'mk',
    'mt',
    'md',
    'mc',
    'me',
    'nl',
    'no',
    'pl',
    'pt',
    'ro',
    'ru',
    'sm',
    'rs',
    'sk',
    'si',
    'es',
    'se',
    'ch',
    'ua',
    'gb',
  ]

  interface Props extends HTMLInputAttributes {
    /** The intitial phone number */
    defaultValue: string
    /** Will be called with the updated number in E164 format (e.g. starting with the +46 country code) */
    onChange: (newNumber: string) => void
    /** CSS classes applied to the container element that wraps the input */
    containerClasses?: ClassValue
  }

  let {
    defaultValue,
    onChange,
    class: className,
    containerClasses,
    ...restProps
  }: Props = $props()

  let element: HTMLInputElement
  let iti: Iti = $state()!
  let ready = $state(false)
  let showError = $state(false)
  let phoneError: string | undefined = $state()

  onMount(() => {
    const isE164Number = defaultValue.startsWith('+')
    element.value = defaultValue

    // Improve UX when the defaultValue is set by only showing the number once it has been formatted
    // This makes the loading UX smoother than if we rapidly show multiple number formats
    if (isE164Number) {
      let proto = Object.getPrototypeOf(element)
      let get = Object.getOwnPropertyDescriptor(proto, 'value')!.get!
      let set = Object.getOwnPropertyDescriptor(proto, 'value')!.set!

      Object.defineProperty(element, 'value', {
        get,
        set(v: string) {
          // Make sure the phone number has been formatted
          if (v !== defaultValue) {
            ready = true
            // Remove this proxy and use the original getter and setter
            Object.defineProperty(element, 'value', {
              get,
              set,
            })
          }

          return set?.apply(this, arguments as any)
        },
        configurable: true,
      })
    }

    iti = intlTelInput(element, {
      uiTranslations: sv,
      ...(isE164Number ? {} : { initialCountry: 'se' }),
      numberDisplayFormat: 'NATIONAL',
      strictMode: true,
      placeholderNumberPolicy: 'AGGRESSIVE',
      countryOrder: ['se', 'no', 'dk', 'fi', 'de', ...EUROPEAN_COUNTRIES],
      loadUtils: () => import('intl-tel-input/utils'),
    })

    ready = true

    // if (isE164Number) {
    //   // TODO: Figure out how to automatically format the phone number according to the specific country
    //   // iti.handleAutoCountry()
    // } else {
    //   ready = true
    // }

    element.addEventListener(
      'blur',
      () => {
        showError = true
      },
      { once: true },
    )
  })

  $effect(() => {
    if (ready) {
      element.parentElement!.classList.add(
        ...cn('ready', containerClasses).split(' '),
      )
    }
  })

  // IDEA: Maybe simplify the error messages. Might be enough to just show if it's valid or not.
  // However, could also be helpful with more specific errors since we have them.
  const errorMap: Record<ValidationError, string> = {
    IS_POSSIBLE: 'Felaktigt telefonnummer',
    INVALID_COUNTRY_CODE: 'Ogiltig landskod',
    TOO_SHORT: 'För kort',
    TOO_LONG: 'För långt',
    IS_POSSIBLE_LOCAL_ONLY: 'Felaktigt telefonnummer',
    INVALID_LENGTH: 'Felaktig längd',
  }

  onDestroy(() => {
    try {
      iti.destroy()
      // NOTE: (development only): The iti.destroy() crashes with the Astro + Svelte HMR
      // Possible memory leak, but should be fine since this only affects development.
      // This problem could be related to how Astro Islands work with Svelte during dev.
      // Switching to SvelteKit might help resolve this issue.
    } catch {
      // Manually clean up old elements to prevent visual duplicates of for example flags.
      document
        .querySelectorAll('.iti:not(&:last-of-type)')
        .forEach((wrapper) => wrapper.remove())
      iti = null!
    }
  })
</script>

<input
  type="tel"
  bind:this={element}
  class={className}
  style:color={ready ? undefined : 'transparent'}
  {...restProps}
  oninput={
    ready
      ? () => {
          onChange(iti.getNumber('E164'))
          const error = !iti.isValidNumber() && iti.getValidationError()
          phoneError = error ? errorMap[error] : undefined
        }
      : null
  }
  placeholder="070-123 45 67"
/>
{#if showError && phoneError}
  <span>{phoneError}</span>
{/if}

<style>
  :global(.iti:not(.ready) .iti__country-container) {
    visibility: hidden;
  }
</style>

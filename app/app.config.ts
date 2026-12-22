export default ({
  toaster: {
    position: 'bottom-right' as const,
    expand: true,
    duration: 5000,
  },
  ui: {
    header: {
      slots: {
        center: 'flex-1 flex justify-center',
      },
    },
    icons: {
      caution: 'i-carbon-warning-alt',
      copy: 'i-carbon-copy',
      dark: 'i-carbon-moon',
      document: 'i-carbon-document',
      external: 'i-carbon-launch',
      hash: 'i-carbon-hashtag',
      info: 'i-carbon-information',
      light: 'i-carbon-sun',
      menu: 'i-carbon-menu',
      next: 'i-carbon-arrow-right',
      note: 'i-carbon-information',
      prev: 'i-carbon-arrow-left',
      system: 'i-carbon-computer',
      tip: 'i-carbon-idea',
      warning: 'i-carbon-warning',
      chevronDoubleLeft: 'i-carbon-chevron-double-left',
      chevronDoubleRight: 'i-carbon-chevron-double-right',
      chevronDown: 'i-carbon-chevron-down',
      chevronLeft: 'i-carbon-chevron-left',
      chevronRight: 'i-carbon-chevron-right',
      arrowLeft: 'i-carbon-arrow-left',
      arrowRight: 'i-carbon-arrow-right',
      check: 'i-carbon-checkmark',
      close: 'i-carbon-close',
      ellipsis: 'i-carbon-overflow-menu-horizontal',
      loading: 'i-carbon-in-progress',
      minus: 'i-carbon-subtract',
      search: 'i-carbon-search',
    },
    navigationMenu: {
      slots: {
        item: '!py-0',
        link: 'flex flex-col items-center justify-start w-full gap-0.5 w-[90px]',
        linkLabel: 'text-xs text-toned',
        linkTrailing: 'absolute right-2 top-2',
        linkTrailingIcon: 'size-4 text-dimmed',
        childList: '!grid-cols-5',
        childLink: 'flex flex-col items-center justify-start w-full gap-0.5',
        childLinkLabel: 'text-[10px] text-center text-muted',
        childLinkIcon: 'size-6 text-primary',
      },
      variants: {
        active: {
          false: {
            linkLeadingIcon: 'text-toned',
          },
        },
      },
    },
    colors: {
      primary: 'emerald',
      neutral: 'zinc',
      info: 'sky',
      pro: 'emerald',
    },
    separator: {
      slots: {
        border: 'border-default',
      },
    },
    input: {
      slots: {
        base: 'rounded-full',
      },
      variants: {
        variant: {
          outline: 'text-highlighted bg-(--ui-bg-control) ring ring-inset ring-accented',
        },
      },
    },
    textarea: {
      slots: {
        base: 'rounded-xl',
      },
      variants: {
        variant: {
          outline: 'text-highlighted bg-(--ui-bg-control) ring ring-inset ring-accented',
        },
      },
    },
    select: {
      slots: {
        base: 'rounded-full',
        content: 'bg-(--ui-bg-control)',
      },
      variants: {
        variant: {
          outline: 'text-highlighted bg-(--ui-bg-control) ring ring-inset ring-accented hover:bg-elevated disabled:bg-(--ui-bg-control)',
        },
      },
    },
    selectMenu: {
      slots: {
        base: 'rounded-full',
        content: 'bg-(--ui-bg-control)',
      },
      variants: {
        variant: {
          outline: 'text-highlighted bg-(--ui-bg-control) ring ring-inset ring-accented hover:bg-elevated disabled:bg-(--ui-bg-control)',
        },
      },
    },
    inputMenu: {
      slots: {
        base: 'rounded-full',
        content: 'bg-(--ui-bg-control)',
      },
      variants: {
        variant: {
          outline: 'text-highlighted bg-(--ui-bg-control) ring ring-inset ring-accented',
        },
      },
    },
    inputNumber: {
      slots: {
        base: 'rounded-full',
      },
      variants: {
        variant: {
          outline: 'text-highlighted bg-(--ui-bg-control) ring ring-inset ring-accented',
        },
      },
    },
    badge: {
      slots: {
        base: 'rounded-full',
      },
    },
    button: {
      slots: {
        base: 'rounded-full font-semibold',
      },
      variants: {
        size: {
          xs: { base: 'px-2.5' },
          sm: { base: 'px-3 text-sm' },
          md: { base: 'px-3.5 py-2' },
          lg: { base: 'px-4 py-2.5' },
        },
      },
      compoundVariants: [
        {
          color: 'primary',
          variant: 'solid',
          class: 'text-inverted bg-inverted hover:bg-inverted/90 active:bg-inverted/90 disabled:bg-inverted aria-disabled:bg-inverted outline-inverted/25 focus-visible:outline-inverted',
        },
        {
          color: 'neutral',
          variant: 'outline',
          class: 'ring ring-inset ring-accented text-default bg-(--ui-bg-control) hover:bg-elevated active:bg-elevated disabled:bg-(--ui-bg-control) aria-disabled:bg-(--ui-bg-control) outline-inverted/25 focus-visible:outline-3 focus-visible:ring-inverted',
        },
      ],
    },
    card: {
      variants: {
        variant: {
          outline: {
            root: 'rounded-xl bg-elevated ring ring-default divide-y divide-default',
          },
        },
      },
    },
    breadcrumb: {
      defaultVariants: {
        color: 'neutral' as const,
      },
    },
    popover: {
      slots: {
        content: 'bg-(--ui-bg-control)',
      },
    },
    dropdownMenu: {
      slots: {
        content: 'bg-(--ui-bg-control)',
      },
    },
    modal: {
      slots: {
        content: 'bg-(--ui-bg-control)',
      },
    },
    drawer: {
      slots: {
        content: 'bg-(--ui-bg-control)',
      },
    },
    contentNavigation: {
      slots: {
        list: 'space-y-0.5',
        listWithChildren: 'border-none transform mb-5',
      },
      variants: {
        active: {
          true: {
            link: 'bg-muted text-highlighted font-semibold rounded-lg',
            linkLeadingIcon: 'text-highlighted',
          },
          false: {
            link: 'text-toned hover:text-highlighted',
            linkLeadingIcon: 'text-dimmed',
          },
        },
      },
      compoundVariants: [
        {
          color: 'primary',
          variant: 'pill',
          active: true,
          class: {
            link: 'text-highlighted',
          },
        },
      ],
    },
    pageHeader: {
      slots: {
        root: 'relative border-none pt-6 pb-0',
        title: 'text-2xl sm:text-3xl',
        headline: 'mb-2 text-sm font-medium text-muted flex items-center gap-1.5',
      },
    },
    pageBody: {
      base: 'mt-5 pb-12 space-y-8 text-[15px]',
    },
    prose: {
      p: {
        base: 'my-4',
      },
      h2: {
        slots: {
          base: 'text-xl mt-9 mb-3',
        },
      },
      h3: {
        slots: {
          base: 'text-lg mt-7 mb-2',
        },
      },
      code: {
        base: 'px-1 py-px text-[0.875em] font-normal rounded-sm inline-block leading-normal',
        variants: {
          color: {
            neutral: 'border-0 text-highlighted bg-muted',
          },
        },
      },
      th: {
        base: 'px-3 py-2.5 font-medium text-muted border-0 first:border-s-0 border-b border-default',
      },
      td: {
        base: 'px-3 py-3 border-0 first:border-s-0 border-b border-default',
      },
      thead: {
        base: 'bg-transparent',
      },
      pre: {
        slots: {
          base: 'group font-mono text-sm/6 border border-muted bg-elevated rounded-md px-4 py-3 whitespace-pre-wrap wrap-break-word overflow-x-auto outline-primary/25 focus-visible:outline-3 focus-visible:border-primary **:[.line]:block **:[.line.highlight]:-mx-4 **:[.line.highlight]:px-4 **:[.line.highlight]:bg-accented/50!',
        },
      },
      callout: {
        variants: {
          color: {
            primary: {
              base: 'border border-primary/25 border-l-2 border-l-primary bg-(--ui-bg-control) text-primary-800 dark:text-primary-300 [&_a]:text-primary [&_a]:hover:border-primary [&_a]:focus-visible:border-transparent [&_a]:outline-primary/25 [&_a]:focus-visible:outline-3 [&_a]:focus-visible:has-[>code]:outline-0 [&_code]:text-primary-800 dark:[&_code]:text-primary-300 [&_code]:border-primary/25 [&_a]:[&>code]:outline-primary/25 [&_a]:hover:[&>code]:border-primary [&_a]:hover:[&>code]:text-primary [&_a]:focus-visible:[&>code]:border-primary [&_a]:focus-visible:[&>code]:text-primary [&>ul]:marker:text-primary/50',
              externalIcon: 'text-primary-800 dark:text-primary-300',
            },
            success: {
              base: 'border border-success/25 border-l-2 border-l-success bg-(--ui-bg-control) text-success-800 dark:text-success-300 [&_a]:text-success [&_a]:hover:border-success [&_a]:focus-visible:border-transparent [&_a]:outline-success/25 [&_a]:focus-visible:outline-3 [&_a]:focus-visible:has-[>code]:outline-0 [&_code]:text-success-800 dark:[&_code]:text-success-300 [&_code]:border-success/25 [&_a]:[&>code]:outline-success/25 [&_a]:hover:[&>code]:border-success [&_a]:hover:[&>code]:text-success [&_a]:focus-visible:[&>code]:border-success [&_a]:focus-visible:[&>code]:text-success [&>ul]:marker:text-success/50',
              externalIcon: 'text-success-800 dark:text-success-300',
            },
            info: {
              base: 'border border-info/25 border-l-2 border-l-info bg-(--ui-bg-control) text-info-800 dark:text-info-300 [&_a]:text-info [&_a]:hover:border-info [&_a]:focus-visible:border-transparent [&_a]:outline-info/25 [&_a]:focus-visible:outline-3 [&_a]:focus-visible:has-[>code]:outline-0 [&_code]:text-info-800 dark:[&_code]:text-info-300 [&_code]:border-info/25 [&_a]:[&>code]:outline-info/25 [&_a]:hover:[&>code]:border-info [&_a]:hover:[&>code]:text-info [&_a]:focus-visible:[&>code]:border-info [&_a]:focus-visible:[&>code]:text-info [&>ul]:marker:text-info/50',
              externalIcon: 'text-info-800 dark:text-info-300',
            },
            warning: {
              base: 'border border-warning/25 border-l-2 border-l-warning bg-(--ui-bg-control) text-warning-800 dark:text-warning-300 [&_a]:text-warning [&_a]:hover:border-warning [&_a]:focus-visible:border-transparent [&_a]:outline-warning/25 [&_a]:focus-visible:outline-3 [&_a]:focus-visible:has-[>code]:outline-0 [&_code]:text-warning-800 dark:[&_code]:text-warning-300 [&_code]:border-warning/25 [&_a]:[&>code]:outline-warning/25 [&_a]:hover:[&>code]:border-warning [&_a]:hover:[&>code]:text-warning [&_a]:focus-visible:[&>code]:border-warning [&_a]:focus-visible:[&>code]:text-warning [&>ul]:marker:text-warning/50',
              externalIcon: 'text-warning-800 dark:text-warning-300',
            },
            error: {
              base: 'border border-error/25 border-l-2 border-l-error bg-(--ui-bg-control) text-error-800 dark:text-error-300 [&_a]:text-error [&_a]:hover:border-error [&_a]:focus-visible:border-transparent [&_a]:outline-error/25 [&_a]:focus-visible:outline-3 [&_a]:focus-visible:has-[>code]:outline-0 [&_code]:text-error-800 dark:[&_code]:text-error-300 [&_code]:border-error/25 [&_a]:[&>code]:outline-error/25 [&_a]:hover:[&>code]:border-error [&_a]:hover:[&>code]:text-error [&_a]:focus-visible:[&>code]:border-error [&_a]:focus-visible:[&>code]:text-error [&>ul]:marker:text-error/50',
              externalIcon: 'text-error-800 dark:text-error-300',
            },
          },
        },
      },
      codeIcon: {
        'robots.txt': 'vscode-icons:file-type-robots',
        'txt': 'vscode-icons:file-type-text',
      },
      a: {
        base: [
          'relative border-none underline underline-offset-4 text-default decoration-transition-all decoration-opacity-70 decoration-[0.1rem] decoration-[var(--ui-text-dimmed)]',
          'transition-all',
          'hover:text-dimmed decoration-opacity-100 hover:underline-offset-1 hover:decoration-[0.1rem]',
        ],
      },
    },
  },
})

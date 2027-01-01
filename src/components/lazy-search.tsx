import { Dialog } from '@base-ui/react/dialog'
import type { SharedProps } from 'fumadocs-ui/components/dialog/search'
import { useEffect, useState, type ComponentType } from 'react'

/**
 * The search dialog, a third of a page's script, loaded once the page works.
 * Until it is here an empty dialog takes the click, so that search still opens.
 * Not `lazy()`: while React hydrates, its fallback is not there to be clicked.
 */
export function LazySearchDialog(props: SharedProps) {
  const [Loaded, setLoaded] = useState<ComponentType<SharedProps>>()

  useEffect(() => {
    void import('@/components/search').then((search) =>
      setLoaded(() => search.default),
    )
  }, [])

  return Loaded ? (
    <Loaded {...props} />
  ) : (
    <Dialog.Root
      open={props.open}
      onOpenChange={props.onOpenChange}
      handle={props.dialogHandle}
    />
  )
}

import type { ReactNode } from 'react'
import { messageOf } from '../../api/errors'
import { useSalonPage, type PageView } from '../../api/salonPage'
import { ErrorState, Loading, Page } from '../../components/ui'
import { useT } from '../../i18n'
import { HUB } from './parts'

/** A part of the page once the page is read; until then loading, or why not. */
export function WithPage({ title, children }: { title: string; children: (page: PageView) => ReactNode }) {
  const t = useT()
  const page = useSalonPage(true, true)
  if (page.data) return children(page.data)
  return (
    <Page back={HUB} title={title}>
      {page.isPending ? <Loading /> : <ErrorState message={page.isError ? messageOf(page.error) : t('page.loadFailed')} onRetry={() => void page.refetch()} />}
    </Page>
  )
}

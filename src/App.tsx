import { useEffect, useState } from 'react'
import { PageDock } from '@/components/PageDock'
import { ViewToggle } from '@/components/ViewToggle'
import { cn } from '@/lib/utils'
import { parseTab, type TabId, type ViewMode } from '@/lib/itinerary'
import { ItineraryPage } from '@/pages/ItineraryPage'
import { LodgingPage } from '@/pages/LodgingPage'
import { PlanningPage } from '@/pages/PlanningPage'
import { BudgetPage } from '@/pages/BudgetPage'
import { FlightsPage } from '@/pages/FlightsPage'
import { FlightsProvider } from '@/lib/flights-context'
import './atlas.css'
import { trip } from '@/trip'
import { chapterFromHash } from '@/lib/atlas'

const widths: Record<TabId, string> = {
  itinerary: 'max-w-lg',
  rsvp: 'max-w-xl',
  planning: 'max-w-lg',
  budget: 'max-w-lg',
  lodging: 'max-w-lg',
  flights: 'max-w-lg',
}

function viewFromHash(hash: string): ViewMode {
  return chapterFromHash(hash) ? 'cards' : 'list'
}

export default function App() {
  const [tab, setTab] = useState<TabId>(() =>
    parseTab(typeof window === 'undefined' ? '' : window.location.hash),
  )
  const [mode, setMode] = useState<ViewMode>(() =>
    viewFromHash(typeof window === 'undefined' ? '' : window.location.hash),
  )
  const mapVisible = tab === 'itinerary' && mode === 'cards'

  useEffect(() => {
    const onHash = () => {
      const hash = window.location.hash
      const nextTab = parseTab(hash)
      setTab(nextTab)
      if (nextTab === 'itinerary') setMode(viewFromHash(hash))
    }
    window.addEventListener('hashchange', onHash)
    if (!window.location.hash) {
      window.history.replaceState(null, '', '#itinerary')
    }
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  function go(next: TabId) {
    if (next === tab) return
    window.location.hash = next
  }

  function changeView(next: ViewMode) {
    if (next === mode) return
    const path = next === 'list' ? '#itinerary' : '#itinerary/tokyo'
    window.history.replaceState(window.history.state, '', path)
    setMode(next)
  }

  const header = (
    <header className={mapVisible ? 'itinerary-map-header' : 'relative z-20 mb-5 space-y-2'}>
      <h1 className="text-3xl font-medium tracking-tight">{trip.meta.title}</h1>
      <p className="text-sm text-zinc-600">{trip.meta.datesLabel}</p>
    </header>
  )

  return (
    <FlightsProvider>
      <div className={cn('min-h-svh bg-zinc-50 text-zinc-950', mapVisible && 'itinerary-map-shell')}>
        <main
          className={mapVisible ? 'itinerary-map-page' : cn(
            'mx-auto w-full px-5 pt-8 pb-28 md:pt-10 md:pb-28',
            widths[tab],
          )}
        >
          {mapVisible ? (
            <div className="itinerary-map-chrome">
              <div className="itinerary-map-banner">
                {header}
                <div className="itinerary-map-switch">
                  <ViewToggle mode={mode} onChange={changeView} />
                </div>
              </div>
              <PageDock tab={tab} onChange={go} placement="header" />
            </div>
          ) : header}
          {tab === 'itinerary' ? (
            <ItineraryPage mode={mode} onModeChange={changeView} />
          ) : null}
          {tab === 'planning' ? <PlanningPage /> : null}
          {tab === 'budget' ? <BudgetPage /> : null}
          {tab === 'lodging' ? <LodgingPage /> : null}
          {tab === 'flights' ? <FlightsPage /> : null}
        </main>
        {!mapVisible && <PageDock tab={tab} onChange={go} />}
      </div>
    </FlightsProvider>
  )
}

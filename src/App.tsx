import { lazy, Suspense } from 'react'
import { Gallery } from './components/Gallery'
import { Studio } from './components/Studio'
import { useHashRoute } from './hooks/useHashRoute'
import { getTool } from './tools'

// The kit studio brings its own drawing code and eleven font files, so it loads only when opened.
const KitRoute = lazy(() => import('./components/kit').then((m) => m.openKit()))

export default function App() {
  const route = useHashRoute()
  if (route.name === 'kit') {
    return (
      <Suspense fallback={<div className="min-h-dvh" />}>
        <KitRoute repo={route.repo} data={route.data} />
      </Suspense>
    )
  }
  const tool = route.name === 'tool' ? getTool(route.id) : undefined
  if (route.name === 'tool' && tool) {
    // key: switching tools starts a fresh studio (history, locks, playback)
    return <Studio key={tool.id} tool={tool} data={route.data} />
  }
  return <Gallery />
}

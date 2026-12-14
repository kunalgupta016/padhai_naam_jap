import { useState } from 'react'
import Dashboard from './components/Dashboard'
import KathaSanctuary from './components/KathaSanctuary'
import Layout from './components/Layout'
import NaamJap from './components/NaamJap'
import StatsSettings from './components/StatsSettings'
import StudyFocus from './components/StudyFocus'
import { useNityaStore } from './hooks/useNityaStore'
import { useReminders } from './hooks/useReminders'

export default function App() {
  const [activeTab, setActiveTab] = useState('home')
  const store = useNityaStore()
  useReminders(store)

  return (
    <Layout
      activeTab={activeTab}
      onTabChange={setActiveTab}
      currentStreak={store.currentStreak}
      dailyStatus={store.dailyStatus}
    >
      {activeTab === 'home' && <Dashboard store={store} onNavigate={setActiveTab} />}
      {activeTab === 'jap' && <NaamJap store={store} />}
      {activeTab === 'katha' && <KathaSanctuary store={store} />}
      {activeTab === 'study' && <StudyFocus store={store} />}
      {activeTab === 'stats' && <StatsSettings store={store} />}
    </Layout>
  )
}

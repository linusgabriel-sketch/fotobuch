import { useState } from 'react'
import { Ebenen, Knopf } from './bausteine'
import { Testseiten } from './Testseiten'

export function App() {
  const [test, setTest] = useState(false)
  return (
    <>
      <div className="start"><h1>Fotobuch</h1><Knopf art="haupt" onClick={() => setTest(true)}>Testseiten exportieren</Knopf></div>
      {test && <Testseiten zu={() => setTest(false)} />}
      <Ebenen />
    </>
  )
}

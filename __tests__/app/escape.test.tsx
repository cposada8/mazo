import { describe, expect, it } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { useEscape } from '@/components/capa'

/** Escape closes the layer on top, and only that one (Phase 153). */

function Capa({ nombre, children }: { nombre: string; children?: React.ReactNode }) {
  const [abierta, setAbierta] = useState(true)
  useEscape(abierta, () => setAbierta(false))
  return abierta ? (
    <div>
      <p>{nombre}</p>
      {children}
    </div>
  ) : null
}

describe('Escape', () => {
  it('closes the top layer first, then the one under it', () => {
    render(
      <Capa nombre="el menú">
        <Capa nombre="las reglas" />
      </Capa>,
    )
    expect(screen.getByText('las reglas')).toBeTruthy()
    act(() => {
      fireEvent.keyDown(window, { key: 'Escape' })
    })
    expect(screen.queryByText('las reglas')).toBeNull()
    expect(screen.getByText('el menú')).toBeTruthy()
    act(() => {
      fireEvent.keyDown(window, { key: 'Escape' })
    })
    expect(screen.queryByText('el menú')).toBeNull()
  })

  it('closes a layer opened later over one already open, though rendered first', async () => {
    function Mesa() {
      const [reglas, setReglas] = useState(false)
      useEscape(reglas, () => setReglas(false))
      return (
        <>
          {reglas && <p>las reglas</p>}
          <button onClick={() => setReglas(true)}>abrir</button>
          <Capa nombre="el menú" />
        </>
      )
    }
    render(<Mesa />)
    await act(async () => {})
    fireEvent.click(screen.getByText('abrir'))
    await act(async () => {})
    act(() => {
      fireEvent.keyDown(window, { key: 'Escape' })
    })
    expect(screen.queryByText('las reglas')).toBeNull()
    expect(screen.getByText('el menú')).toBeTruthy()
  })
})

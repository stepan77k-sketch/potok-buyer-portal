import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { parsedOrder } from './domain/order'
import './styles.css'
import './responsive.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {parsedOrder.success ? (
      <App order={parsedOrder.data} />
    ) : (
      <main className="container error" role="alert">
        <h1>Не удалось проверить данные заявки</h1>
        <p>Пока мы уточняем состав и сумму, скачивание счёта недоступно.</p>
      </main>
    )}
  </StrictMode>,
)

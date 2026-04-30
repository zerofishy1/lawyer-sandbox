import { Link } from 'react-router-dom'
import Seo from '../components/Seo'
export default function NotFound() {
  return (
    <div className="card p-6">
      <Seo
        title="Страница не найдена | Legal Sandbox"
        description="Служебная страница 404."
        noindex
      />
      <div className="text-xl font-semibold mb-2">404 — страница не найдена</div>
      <Link to="/" className="btn btn-primary">На главную</Link>
    </div>
  )
}

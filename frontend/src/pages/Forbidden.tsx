import { Link } from "react-router-dom";
import Seo from "../components/Seo";

export default function Forbidden() {
  return (
    <div className="card p-6 max-w-xl mx-auto">
      <Seo
        title="Доступ запрещен | Legal Sandbox"
        description="Служебная страница с сообщением о запрете доступа."
        canonicalPath="/forbidden"
        noindex
      />
      <h1 className="text-xl font-semibold mb-2">403 Forbidden</h1>
      <p className="text-muted mb-4">Недостаточно прав для выполнения этого действия.</p>
      <Link to="/" className="btn btn-primary">
        На главную
      </Link>
    </div>
  );
}

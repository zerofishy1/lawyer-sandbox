import { Link } from "react-router-dom";

import Seo from "../components/Seo";

export default function Features() {
  return (
    <div className="grid gap-6">
      <Seo
        title="Возможности Legal Sandbox"
        description="Обзор функций Legal Sandbox: проверка документов, фильтрация, работа с вложениями, ролевой доступ и интеграции."
        canonicalPath="/features"
      />

      <header className="card p-8">
        <p className="uppercase tracking-[0.24em] text-xs text-muted">Product overview</p>
        <h1 className="text-4xl font-bold mt-4">Возможности платформы для юридического документооборота</h1>
        <p className="text-base text-muted mt-4 max-w-3xl">
          Эта страница приоритетна для поисковой выдачи: она концентрирует ключевые сценарии использования системы и объясняет, как платформа решает прикладные задачи.
        </p>
      </header>

      <section className="grid md:grid-cols-2 gap-4">
        <article className="card p-5">
          <h2 className="text-xl font-semibold">Проверка документов</h2>
          <p className="text-sm text-muted mt-2">Загрузка, разбиение на блоки, анализ проблемных участков и переход к найденным фрагментам.</p>
        </article>
        <article className="card p-5">
          <h2 className="text-xl font-semibold">Списки и фильтры</h2>
          <p className="text-sm text-muted mt-2">Поиск, серверная сортировка, пагинация и сохранение состояния фильтров в URL.</p>
        </article>
        <article className="card p-5">
          <h2 className="text-xl font-semibold">Файловые вложения</h2>
          <p className="text-sm text-muted mt-2">Хранение файлов в S3-совместимом хранилище, список вложений и выдача pre-signed ссылок.</p>
        </article>
        <article className="card p-5">
          <h2 className="text-xl font-semibold">RBAC и безопасность</h2>
          <p className="text-sm text-muted mt-2">Разграничение прав по ролям, корректные статусы `403/404` и обработка конфликтов при записи.</p>
        </article>
      </section>

      <section className="card p-6">
        <h2 className="text-2xl font-semibold">Маршруты и SEO-подход</h2>
        <div className="grid md:grid-cols-3 gap-4 mt-5">
          <div>
            <h3 className="font-semibold">Публичные страницы</h3>
            <p className="text-sm text-muted mt-2">`/`, `/features`, `/about` индексируются и попадают в sitemap.</p>
          </div>
          <div>
            <h3 className="font-semibold">Закрытые разделы</h3>
            <p className="text-sm text-muted mt-2">`/dashboard`, `/projects`, `/upload`, `/sandbox`, `/rules`, `/settings` помечаются как `noindex`.</p>
          </div>
          <div>
            <h3 className="font-semibold">Единый стиль URL</h3>
            <p className="text-sm text-muted mt-2">Все маршруты используют краткие читаемые slug’и и единый подход к именованию.</p>
          </div>
        </div>
        <div className="mt-6">
          <Link className="btn btn-primary" to="/login">
            Перейти к приложению
          </Link>
        </div>
      </section>
    </div>
  );
}

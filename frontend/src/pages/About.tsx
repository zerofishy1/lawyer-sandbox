import Seo from "../components/Seo";

export default function About() {
  return (
    <article className="grid gap-6 max-w-4xl">
      <Seo
        title="О Legal Sandbox"
        description="Описание платформы Legal Sandbox, ее архитектуры, сценариев использования и ключевых возможностей."
        canonicalPath="/about"
      />

      <header className="card p-8">
        <h1 className="text-4xl font-bold">О системе Legal Sandbox</h1>
        <p className="text-base text-muted mt-4 leading-relaxed">
          Legal Sandbox - это веб-приложение для загрузки, анализа и сопровождения юридических документов. Платформа объединяет работу с документами, файловые вложения, роли пользователей и внешние интеграции.
        </p>
      </header>

      <section className="card p-6">
        <h2 className="text-2xl font-semibold">Что умеет приложение</h2>
        <div className="grid md:grid-cols-2 gap-4 mt-5">
          <div>
            <h3 className="font-semibold">Работа с документами</h3>
            <p className="text-sm text-muted mt-2">Загрузка, просмотр, фильтрация, поиск, сортировка, пагинация и редактирование записей.</p>
          </div>
          <div>
            <h3 className="font-semibold">Объектное хранилище</h3>
            <p className="text-sm text-muted mt-2">Файлы хранятся отдельно, а доступ к ним выдается через защищенные временные ссылки.</p>
          </div>
          <div>
            <h3 className="font-semibold">RBAC</h3>
            <p className="text-sm text-muted mt-2">Права на чтение, изменение, удаление и управление ролями зависят от учетной записи пользователя.</p>
          </div>
          <div>
            <h3 className="font-semibold">SEO и интеграции</h3>
            <p className="text-sm text-muted mt-2">Публичные страницы индексируются, а внешние данные подключаются через backend-адаптер с graceful degradation.</p>
          </div>
        </div>
      </section>

      <section className="card p-6">
        <h2 className="text-2xl font-semibold">Почему эта страница публичная</h2>
        <p className="text-sm text-muted mt-3 leading-relaxed">
          Раздел описывает продукт, не содержит закрытых пользовательских данных и поэтому включен в `sitemap.xml`. Это делает его подходящим кандидатом для поисковой выдачи и социального предпросмотра ссылок.
        </p>
      </section>
    </article>
  );
}

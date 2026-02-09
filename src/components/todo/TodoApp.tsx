import { useState, useMemo } from 'react';
import { useTodoStorage } from '@/hooks/useTodoStorage';
import { TodoFilter, TodoSort } from '@/types/todo.types';
import { TodoForm } from './TodoForm';
import { TodoFilters } from './TodoFilters';
import { TodoStats } from './TodoStats';
import { TodoItem } from './TodoItem';
import { CheckCircle2 } from 'lucide-react';

export function TodoApp() {
  const { todos, addTodo, updateTodo, deleteTodo, toggleComplete, clearCompleted } = useTodoStorage();
  const [filter, setFilter] = useState<TodoFilter>('all');
  const [sort, setSort] = useState<TodoSort>('date');
  const [search, setSearch] = useState('');

  // Filter and sort todos
  const filteredAndSortedTodos = useMemo(() => {
    let filtered = todos;

    // Apply filter
    if (filter === 'active') {
      filtered = filtered.filter((todo) => !todo.completed);
    } else if (filter === 'completed') {
      filtered = filtered.filter((todo) => todo.completed);
    }

    // Apply search
    if (search.trim()) {
      const searchLower = search.toLowerCase();
      filtered = filtered.filter((todo) =>
        todo.title.toLowerCase().includes(searchLower) ||
        (todo.description && todo.description.toLowerCase().includes(searchLower))
      );
    }

    // Apply sort
    const sorted = [...filtered];
    if (sort === 'date') {
      sorted.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } else if (sort === 'priority') {
      const priorityOrder = { high: 0, medium: 1, low: 2 };
      sorted.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);
    } else if (sort === 'alphabetical') {
      sorted.sort((a, b) => a.title.localeCompare(b.title, 'de'));
    }

    return sorted;
  }, [todos, filter, sort, search]);

  const completedCount = todos.filter((t) => t.completed).length;

  return (
    <div className="space-y-6">
      {/* Statistics */}
      <TodoStats todos={todos} />

      {/* Add Todo Form */}
      <TodoForm onAdd={addTodo} />

      {/* Filters */}
      <TodoFilters
        filter={filter}
        sort={sort}
        search={search}
        onFilterChange={setFilter}
        onSortChange={setSort}
        onSearchChange={setSearch}
        onClearCompleted={clearCompleted}
        completedCount={completedCount}
      />

      {/* Todo List */}
      <div className="space-y-3">
        {filteredAndSortedTodos.length === 0 ? (
          <div className="text-center py-12">
            <CheckCircle2 className="h-16 w-16 mx-auto text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-medium text-muted-foreground mb-2">
              {search.trim() ? 'Keine Aufgaben gefunden' : todos.length === 0 ? 'Keine Aufgaben vorhanden' : 'Keine Aufgaben in dieser Ansicht'}
            </h3>
            <p className="text-sm text-muted-foreground">
              {todos.length === 0 ? 'Fügen Sie Ihre erste Aufgabe hinzu, um loszulegen.' : 'Versuchen Sie einen anderen Filter oder eine andere Suche.'}
            </p>
          </div>
        ) : (
          filteredAndSortedTodos.map((todo) => (
            <TodoItem
              key={todo.id}
              todo={todo}
              onToggle={toggleComplete}
              onUpdate={updateTodo}
              onDelete={deleteTodo}
            />
          ))
        )}
      </div>
    </div>
  );
}

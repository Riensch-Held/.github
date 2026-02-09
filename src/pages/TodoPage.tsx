import { TodoApp } from '@/components/todo/TodoApp';
import { CheckSquare } from 'lucide-react';

export default function TodoPage() {
  return (
    <div className="container max-w-4xl mx-auto py-8 px-4">
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <CheckSquare className="h-8 w-8 text-primary" />
          <h1 className="text-3xl font-bold">To-Do Liste</h1>
        </div>
        <p className="text-muted-foreground">
          Verwalten Sie Ihre Aufgaben effizient mit Prioritäten und Fälligkeitsdaten.
        </p>
      </div>
      
      <TodoApp />
    </div>
  );
}

import { TodoFilter, TodoSort } from '@/types/todo.types';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Search, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

interface TodoFiltersProps {
  filter: TodoFilter;
  sort: TodoSort;
  search: string;
  onFilterChange: (filter: TodoFilter) => void;
  onSortChange: (sort: TodoSort) => void;
  onSearchChange: (search: string) => void;
  onClearCompleted: () => void;
  completedCount: number;
}

export function TodoFilters({
  filter,
  sort,
  search,
  onFilterChange,
  onSortChange,
  onSearchChange,
  onClearCompleted,
  completedCount,
}: TodoFiltersProps) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="space-y-3">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Aufgaben durchsuchen..."
              className="pl-9"
            />
          </div>

          {/* Filters and Sort */}
          <div className="flex flex-wrap gap-2">
            <div className="flex gap-1 flex-wrap">
              <Button
                size="sm"
                variant={filter === 'all' ? 'default' : 'outline'}
                onClick={() => onFilterChange('all')}
              >
                Alle
              </Button>
              <Button
                size="sm"
                variant={filter === 'active' ? 'default' : 'outline'}
                onClick={() => onFilterChange('active')}
              >
                Aktiv
              </Button>
              <Button
                size="sm"
                variant={filter === 'completed' ? 'default' : 'outline'}
                onClick={() => onFilterChange('completed')}
              >
                Erledigt
              </Button>
            </div>

            <div className="flex-1 min-w-[200px]">
              <Select value={sort} onValueChange={(val) => onSortChange(val as TodoSort)}>
                <SelectTrigger>
                  <SelectValue placeholder="Sortierung" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="date">Nach Datum</SelectItem>
                  <SelectItem value="priority">Nach Priorität</SelectItem>
                  <SelectItem value="alphabetical">Alphabetisch</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {completedCount > 0 && (
              <Button
                size="sm"
                variant="outline"
                onClick={onClearCompleted}
                className="ml-auto"
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Erledigte löschen
                <Badge variant="secondary" className="ml-2">
                  {completedCount}
                </Badge>
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

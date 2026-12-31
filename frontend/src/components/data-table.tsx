import { cn } from "cn";
import type { ReactNode } from "react";

import { Pager } from "@/components/list-controls";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export interface Column<Row> {
  header: string;
  cell: (row: Row) => ReactNode;
  // Applies to the heading and the cells alike.
  align?: "right";
  className?: string;
  // For a column of buttons: the heading is only read out.
  hideHeader?: boolean;
}

// Every list table in the app: the same spacing, row height and pager.
export function DataTable<Row>({
  columns,
  rows,
  rowKey,
  empty,
  paging,
}: {
  columns: Column<Row>[];
  rows: Row[];
  rowKey: (row: Row, index: number) => string;
  empty: string;
  paging?: {
    page: number;
    pages: number;
    total: number;
    perPage: number;
    noun: string;
    plural?: string;
    onPage: (page: number) => void;
  };
}) {
  const align = (column: Column<Row>) =>
    cn("px-3", column.align === "right" && "text-right tabular-nums");

  return (
    <div className="space-y-2">
      <Card className="gap-0 overflow-hidden py-0">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              {columns.map((column) => (
                <TableHead key={column.header} className={cn("h-9", align(column))}>
                  <span className={column.hideHeader ? "sr-only" : undefined}>
                    {column.header}
                  </span>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row, index) => (
              <TableRow key={rowKey(row, index)}>
                {columns.map((column) => (
                  <TableCell
                    key={column.header}
                    className={cn("h-11 py-1.5", align(column), column.className)}
                  >
                    {column.cell(row)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
            {rows.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-24 text-center text-muted-foreground"
                >
                  {empty}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>
      {paging && <Pager {...paging} />}
    </div>
  );
}

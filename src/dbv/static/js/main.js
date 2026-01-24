let currentTable = null;
let dataTable = null;

const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.svg'];

function isImagePath(value) {
    if (typeof value !== 'string') return false;
    const lower = value.toLowerCase();
    return imageExtensions.some(ext => lower.endsWith(ext));
}

function formatCellValue(value) {
    if (value === null) {
        return '<span class="null-value">NULL</span>';
    }
    if (isImagePath(value)) {
        const encodedPath = encodeURIComponent(value);
        return `<a href="/image?path=${encodedPath}" target="_blank" class="image-link">${escapeHtml(value)}</a>`;
    }
    return escapeHtml(String(value));
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

async function loadTables() {
    try {
        const response = await fetch('/api/tables');
        const data = await response.json();

        if (data.error) {
            console.error('Error loading tables:', data.error);
            return;
        }

        const tableList = document.getElementById('table-list');
        tableList.innerHTML = '';

        data.tables.forEach(table => {
            const li = document.createElement('li');
            li.innerHTML = `
                <span class="table-name">${escapeHtml(table.name)}</span>
                <span class="row-count">${table.row_count}</span>
            `;
            li.addEventListener('click', () => selectTable(table.name));
            tableList.appendChild(li);
        });
    } catch (error) {
        console.error('Error loading tables:', error);
    }
}

async function selectTable(tableName) {
    currentTable = tableName;

    document.querySelectorAll('#table-list li').forEach(li => {
        li.classList.remove('active');
        if (li.querySelector('.table-name').textContent === tableName) {
            li.classList.add('active');
        }
    });

    document.getElementById('current-table-name').textContent = tableName;
    document.getElementById('btn-schema').disabled = false;
    document.getElementById('btn-export-csv').disabled = false;
    document.getElementById('btn-export-json').disabled = false;

    document.getElementById('no-table-selected').classList.add('hidden');
    document.getElementById('table-wrapper').classList.remove('hidden');

    await loadTableData(tableName);
}

async function loadTableData(tableName, isQueryResult = false) {
    try {
        let data;
        if (isQueryResult) {
            data = tableName;
        } else {
            const response = await fetch(`/api/tables/${encodeURIComponent(tableName)}?limit=10000`);
            data = await response.json();
        }

        if (data.error) {
            console.error('Error loading data:', data.error);
            return;
        }

        if (dataTable) {
            dataTable.destroy();
            $('#data-table thead').empty();
            $('#data-table tbody').empty();
        }

        const thead = document.querySelector('#data-table thead');
        const headerRow = document.createElement('tr');
        data.columns.forEach(col => {
            const th = document.createElement('th');
            th.textContent = col;
            headerRow.appendChild(th);
        });
        thead.appendChild(headerRow);

        const tbody = document.querySelector('#data-table tbody');
        data.rows.forEach(row => {
            const tr = document.createElement('tr');
            data.columns.forEach(col => {
                const td = document.createElement('td');
                td.innerHTML = formatCellValue(row[col]);
                tr.appendChild(td);
            });
            tbody.appendChild(tr);
        });

        dataTable = $('#data-table').DataTable({
            scrollX: true,
            scrollY: 'calc(100vh - 250px)',
            scrollCollapse: true,
            paging: true,
            pageLength: 50,
            lengthMenu: [[25, 50, 100, 500, -1], [25, 50, 100, 500, 'All']],
            order: [],
            dom: '<"top"lf>rt<"bottom"ip>',
            language: {
                search: 'Filter:',
                lengthMenu: 'Show _MENU_ rows',
                info: 'Showing _START_ to _END_ of _TOTAL_ rows',
                infoEmpty: 'No data',
                infoFiltered: '(filtered from _MAX_ total)',
                paginate: {
                    first: '<<',
                    last: '>>',
                    next: '>',
                    previous: '<'
                }
            }
        });

    } catch (error) {
        console.error('Error loading table data:', error);
    }
}

async function loadSchema(tableName) {
    try {
        const response = await fetch(`/api/tables/${encodeURIComponent(tableName)}/schema`);
        const data = await response.json();

        if (data.error) {
            console.error('Error loading schema:', data.error);
            return;
        }

        document.getElementById('schema-table-name').textContent = tableName;

        const tbody = document.querySelector('#schema-table tbody');
        tbody.innerHTML = '';

        data.columns.forEach(col => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${col.cid}</td>
                <td>${escapeHtml(col.name)}</td>
                <td>${escapeHtml(col.type || 'ANY')}</td>
                <td>${col.notnull ? 'YES' : ''}</td>
                <td>${col.default !== null ? escapeHtml(String(col.default)) : ''}</td>
                <td>${col.pk ? 'YES' : ''}</td>
            `;
            tbody.appendChild(tr);
        });

        document.getElementById('schema-modal').classList.remove('hidden');
    } catch (error) {
        console.error('Error loading schema:', error);
    }
}

async function runQuery() {
    const sql = document.getElementById('sql-input').value.trim();
    if (!sql) return;

    const status = document.getElementById('query-status');
    status.textContent = 'Running...';
    status.className = '';

    try {
        const response = await fetch('/api/query', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sql })
        });
        const data = await response.json();

        if (data.error) {
            status.textContent = `Error: ${data.error}`;
            status.className = 'error';
            return;
        }

        status.textContent = `${data.total} rows returned`;
        status.className = 'success';

        document.getElementById('current-table-name').textContent = 'Query Result';
        document.getElementById('btn-schema').disabled = true;
        document.getElementById('btn-export-csv').disabled = true;
        document.getElementById('btn-export-json').disabled = true;

        document.getElementById('no-table-selected').classList.add('hidden');
        document.getElementById('table-wrapper').classList.remove('hidden');

        await loadTableData(data, true);
    } catch (error) {
        status.textContent = `Error: ${error.message}`;
        status.className = 'error';
    }
}

function exportData(format) {
    if (!currentTable) return;
    window.open(`/api/export/${encodeURIComponent(currentTable)}?format=${format}`, '_blank');
}

document.addEventListener('DOMContentLoaded', () => {
    loadTables();

    document.getElementById('btn-schema').addEventListener('click', () => {
        if (currentTable) loadSchema(currentTable);
    });

    document.getElementById('btn-export-csv').addEventListener('click', () => exportData('csv'));
    document.getElementById('btn-export-json').addEventListener('click', () => exportData('json'));

    document.getElementById('btn-toggle-query').addEventListener('click', () => {
        document.getElementById('query-panel').classList.toggle('hidden');
    });

    document.getElementById('btn-run-query').addEventListener('click', runQuery);

    document.getElementById('sql-input').addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            runQuery();
        }
    });

    document.querySelector('.modal-close').addEventListener('click', () => {
        document.getElementById('schema-modal').classList.add('hidden');
    });

    document.getElementById('schema-modal').addEventListener('click', (e) => {
        if (e.target.id === 'schema-modal') {
            document.getElementById('schema-modal').classList.add('hidden');
        }
    });
});

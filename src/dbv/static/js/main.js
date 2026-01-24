let currentTable = null;
let dataTable = null;
let currentColumnTypes = {};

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

function getColumnFilterType(sqliteType) {
    const type = (sqliteType || '').toUpperCase();
    if (type.includes('INT') || type.includes('REAL') ||
        type.includes('NUMERIC') || type.includes('FLOAT') ||
        type.includes('DOUBLE') || type.includes('DECIMAL')) {
        return 'numeric';
    }
    if (type.includes('DATE') || type.includes('TIME') || type.includes('TIMESTAMP')) {
        return 'date';
    }
    return 'text';
}

function createFilterRow(columns, columnTypes) {
    const tr = document.createElement('tr');
    tr.className = 'filter-row';

    columns.forEach((col, index) => {
        const th = document.createElement('th');
        const filterType = getColumnFilterType(columnTypes[col]);

        if (filterType === 'numeric') {
            th.innerHTML = `
                <div class="filter-range">
                    <input type="number" class="filter-input filter-min" data-column="${index}" placeholder="Min">
                    <input type="number" class="filter-input filter-max" data-column="${index}" placeholder="Max">
                </div>
            `;
        } else if (filterType === 'date') {
            th.innerHTML = `
                <div class="filter-range">
                    <input type="date" class="filter-input filter-min" data-column="${index}" title="From">
                    <input type="date" class="filter-input filter-max" data-column="${index}" title="To">
                </div>
            `;
        } else {
            th.innerHTML = `
                <input type="text" class="filter-input filter-text" data-column="${index}" placeholder="Filter...">
            `;
        }

        tr.appendChild(th);
    });

    return tr;
}

function bindFilterEvents() {
    $('.filter-text').on('keyup change', function() {
        const colIndex = $(this).data('column');
        const value = this.value;
        dataTable.column(colIndex).search(value).draw();
    });

    $('.filter-min, .filter-max').on('keyup change', function() {
        dataTable.draw();
    });
}

$.fn.dataTable.ext.search.push(function(settings, data, dataIndex) {
    const filterRow = document.querySelector('.filter-row');
    if (!filterRow) return true;

    const minInputs = filterRow.querySelectorAll('.filter-min');
    const maxInputs = filterRow.querySelectorAll('.filter-max');

    for (let i = 0; i < minInputs.length; i++) {
        const minInput = minInputs[i];
        const maxInput = maxInputs[i];
        const colIndex = parseInt(minInput.dataset.column);
        const minVal = minInput.value;
        const maxVal = maxInput.value;

        if (!minVal && !maxVal) continue;

        const cellValue = data[colIndex];

        if (minInput.type === 'date') {
            const cellDate = cellValue ? new Date(cellValue) : null;
            if (minVal) {
                const minDate = new Date(minVal);
                if (!cellDate || cellDate < minDate) return false;
            }
            if (maxVal) {
                const maxDate = new Date(maxVal);
                maxDate.setHours(23, 59, 59, 999);
                if (!cellDate || cellDate > maxDate) return false;
            }
        } else {
            const cellNum = parseFloat(cellValue);
            if (minVal !== '' && !isNaN(parseFloat(minVal))) {
                if (isNaN(cellNum) || cellNum < parseFloat(minVal)) return false;
            }
            if (maxVal !== '' && !isNaN(parseFloat(maxVal))) {
                if (isNaN(cellNum) || cellNum > parseFloat(maxVal)) return false;
            }
        }
    }

    return true;
});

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
            currentColumnTypes = {};
        } else {
            const response = await fetch(`/api/tables/${encodeURIComponent(tableName)}?limit=10000`);
            data = await response.json();
            currentColumnTypes = data.column_types || {};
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

        if (!isQueryResult && Object.keys(currentColumnTypes).length > 0) {
            const filterRow = createFilterRow(data.columns, currentColumnTypes);
            thead.appendChild(filterRow);
        }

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
            orderCellsTop: true,
            dom: '<"top"l>rt<"bottom"ip>',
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

        if (!isQueryResult) {
            bindFilterEvents();
        }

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

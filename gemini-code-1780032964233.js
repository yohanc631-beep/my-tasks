/**
 * LocalDo - 자바스크립트 할 일 애플리케이션 (마스터 최종판)
 * 설계 특징: 디바운싱 최적화, ARIA 접근성 대응, 드래그&드롭 정렬, 로컬 입출력 예외처리 보강
 */

// DOM 요소 캡처 및 레퍼런스 선언
const todoInput = document.getElementById('todo-input');
const categorySelect = document.getElementById('category-select');
const addBtn = document.getElementById('add-btn');
const todoList = document.getElementById('todo-list');
const filterButtons = document.querySelectorAll('.filter-btn');
const searchInput = document.getElementById('search-input');
const sortSelect = document.getElementById('sort-select');
const clearCompletedBtn = document.getElementById('clear-completed-btn');
const themeToggleBtn = document.getElementById('theme-toggle-btn');
const remainingBadge = document.getElementById('remaining-badge');
const progressBarWrapper = document.getElementById('progress-bar-wrapper');

// 대시보드 스크린 바인더
const todayCountEl = document.getElementById('today-count');
const totalProgressTextEl = document.getElementById('total-progress-text');
const mainProgressBarEl = document.getElementById('main-progress-bar');
const workMiniTextEl = document.getElementById('work-mini-text');
const workMiniBarEl = document.getElementById('work-mini-bar');
const personalMiniTextEl = document.getElementById('personal-mini-text');
const personalMiniBarEl = document.getElementById('personal-mini-bar');
const studyMiniTextEl = document.getElementById('study-mini-text');
const studyMiniBarEl = document.getElementById('study-mini-bar');

// 신규 릴리즈 피처 제어 요소 (백업, 격언, 복구)
const exportBtn = document.getElementById('export-btn');
const importFile = document.getElementById('import-file');
const quoteTextEl = document.getElementById('quote-text');
const cheerTextEl = document.getElementById('cheer-text');
const undoToast = document.getElementById('undo-toast');
const undoBtn = document.getElementById('undo-btn');
const toastMsg = document.getElementById('toast-msg');

// 시스템 전역 상태 메모리
let todos = JSON.parse(localStorage.getItem('todos')) || [];
let currentFilter = localStorage.getItem('currentFilter') || 'all';
let currentTheme = localStorage.getItem('theme') || 'light';
let currentSort = localStorage.getItem('currentSort') || 'custom'; // 기본은 유저 정의 드래그 수동 정렬
let searchQuery = '';
let editingTodoId = null;
let lastDeletedTodo = null; // 최근 삭제 복구를 위한 임시 버퍼 캐시
let toastTimeoutId = null;

const categoryNames = { work: '업무', personal: '개인', study: '공부' };

// 격언 리스트 정의 데이터풀
const quotes = [
    "당신의 열정은 성공의 유일한 열쇠입니다.",
    "가장 확실하게 미래를 예측하는 방법은 직접 미래를 만드는 것이다.",
    "탁월함은 행동이 아니라 습관입니다. 매일 조금씩 전진하세요.",
    "어제보다 나은 오늘의 내가 되는 것에만 집중하세요.",
    "단순하게 시작해서 위대하게 종결지으세요."
];

// 1. 앱 엔진 시동 함수
function init() {
    document.documentElement.setAttribute('data-theme', currentTheme);
    updateThemeButtonUI();
    sortSelect.value = currentSort;
    setActiveFilterButton(currentFilter);
    
    setRandomQuote();
    renderTodos();
    updateDashboard();

    // 성능 효율 최적화: 매 초 렌더링 대신 1분 루프로 상대 시간만 동기화
    setInterval(renderTodos, 60000);
}

// 2. 디바운싱 헬퍼 함수 (고빈도 연속 이벤트 처리로 성능 병목 차단)
function debounce(callback, delay = 250) {
    let timer;
    return (...args) => {
        clearTimeout(timer);
        timer = setTimeout(() => callback(...args), delay);
    };
}

// 3. 랜덤 격언 생성 및 렌더러
function setRandomQuote() {
    try {
        const randomIndex = Math.floor(Math.random() * quotes.length);
        quoteTextEl.textContent = `"${quotes[randomIndex]}"`;
    } catch (e) {
        console.error("격언 로딩 중 예외 핸들링 처리됨:", e);
    }
}

// 4. 완료 스코어 기반 동기부여 알림 메시지 스위칭
function updateCheerMessage(percent) {
    if (todos.length === 0) {
        cheerTextEl.textContent = "새로운 목표를 등록하고 달성해 보세요!";
        return;
    }
    if (percent === 100) cheerTextEl.textContent = "🎉 완벽합니다! 오늘 계획한 모든 태스크를 클리어하셨습니다!";
    else if (percent >= 70) cheerTextEl.textContent = "🔥 엄청난 속도군요! 조금만 더 하면 완주입니다.";
    else if (percent >= 40) cheerTextEl.textContent = "⚡ 순항 중입니다. 멈추지 말고 기세를 이어가세요.";
    else if (percent > 0) cheerTextEl.textContent = "👍 첫 걸음이 반입니다. 하나씩 격파해 봅시다.";
    else cheerTextEl.textContent = "⏳ 계획을 차근차근 실행으로 옮겨볼 시간입니다.";
}

// 5. 통합 대시보드 & 스크린 리더용 ARIA 가공 연동
function updateDashboard() {
    const totalCount = todos.length;
    const completedCount = todos.filter(t => t.completed).length;
    const remainingCount = todos.filter(t => !t.completed).length;

    // 배지 텍스트 갱신
    remainingBadge.textContent = remainingCount;

    // 오늘 가입된 데이터 파싱
    const todayStr = new Date().toDateString();
    const todayTodosCount = todos.filter(t => new Date(t.createdAt).toDateString() === todayStr).length;
    todayCountEl.textContent = todayTodosCount;

    // 진행 백분율 연산
    const totalPercent = totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100);
    totalProgressTextEl.textContent = `${completedCount}/${totalCount} 완료 (${totalPercent}%)`;
    mainProgressBarEl.style.width = `${totalPercent}%`;

    // 접근성 최적화: 스크린 리더용 프로그레스 바 상태 전달 속성 갱신
    progressBarWrapper.setAttribute('aria-valuenow', totalPercent);
    progressBarWrapper.setAttribute('aria-valuetext', `전체 진행률 ${totalPercent}퍼센트`);

    // 미니 서브 바 렌더링 함수
    function setMiniDashboard(category, textEl, barEl) {
        const catTodos = todos.filter(t => t.category === category);
        const catTotal = catTodos.length;
        const catComplete = catTodos.filter(t => t.completed).length;
        const catPercent = catTotal === 0 ? 0 : Math.round((catComplete / catTotal) * 100);
        textEl.textContent = `${catComplete}/${catTotal}`;
        barEl.style.width = `${catPercent}%`;
    }

    setMiniDashboard('work', workMiniTextEl, workMiniBarEl);
    setMiniDashboard('personal', personalMiniTextEl, personalMiniBarEl);
    setMiniDashboard('study', studyMiniTextEl, studyMiniBarEl);

    // 실시간 격언 컴포넌트 메시지 체인지 실행
    updateCheerMessage(totalPercent);
}

// 6. 할 일 등록 로직 (중복 예외 처리 추가)
function addTodo() {
    const todoText = todoInput.value.trim();
    const selectedCategory = categorySelect.value;
    
    if (todoText === '') {
        alert('할 일을 입력해 주세요!');
        return;
    }

    // [요구사항] 중복 검증 로직 가동 (대소문자 및 공백 제거 기준 정교화)
    const isDuplicate = todos.some(todo => 
        todo.text.replace(/\s+/g, '').toLowerCase() === todoText.replace(/\s+/g, '').toLowerCase() && !todo.completed
    );

    if (isDuplicate) {
        if (!confirm('이미 미완료 상태로 등록된 동일한 할 일이 존재합니다. 그래도 추가할까요?')) {
            return;
        }
    }

    const newTodo = {
        id: Date.now(),
        text: todoText,
        category: selectedCategory,
        completed: false,
        createdAt: new Date().toISOString()
    };

    todos.push(newTodo);
    saveDataAndRefresh();

    todoInput.value = '';
    todoInput.focus();
}

// 7. 삭제 및 실행 취소(Undo Toast) 연동 시스템
function deleteTodo(id, element) {
    if (!element) return;
    
    // 복구를 위한 버퍼 메모리 백업 복사
    const targetIndex = todos.findIndex(t => t.id === id);
    if (targetIndex === -1) return;
    
    lastDeletedTodo = { index: targetIndex, data: todos[targetIndex] };
    
    element.classList.add('removing');
    
    // UI 트랜지션 애니메이션 완료 대기 (0.25초)
    setTimeout(() => {
        todos.splice(targetIndex, 1);
        saveDataAndRefresh();
        showUndoToast(`"${lastDeletedTodo.data.text}" 항목을 삭제했습니다.`);
    }, 250);
}

// 삭제 취소 토스트 활성화 팝업
function showUndoToast(message) {
    clearTimeout(toastTimeoutId);
    toastMsg.textContent = message;
    undoToast.setAttribute('aria-hidden', 'false');
    undoToast.classList.add('show');

    // 5초 후 복구 기회 마감 처리 및 자동 소멸
    toastTimeoutId = setTimeout(() => {
        closeUndoToast();
    }, 5000);
}

function closeUndoToast() {
    undoToast.classList.remove('show');
    undoToast.setAttribute('aria-hidden', 'true');
    lastDeletedTodo = null;
}

// Undo 명령 실행부
undoBtn.addEventListener('click', () => {
    if (lastDeletedTodo) {
        // 원래 삭제되었던 그 인덱스 위치 그대로 원복 주입하는 고급 배열 핸들링
        todos.splice(lastDeletedTodo.index, 0, lastDeletedTodo.data);
        saveDataAndRefresh();
        closeUndoToast();
    }
});

// 8. 완료 항목 일괄 청소 삭제
function clearCompletedTodos() {
    const completedItems = todos.filter(t => t.completed);
    if (completedItems.length === 0) {
        alert('삭제할 완료된 할 일이 없습니다.');
        return;
    }

    if (confirm(`완료된 할 일 ${completedItems.length}개를 일괄 삭제하시겠습니까?\n이 작업은 복구(Undo)가 지원되지 않습니다.`)) {
        const completedElements = document.querySelectorAll('.todo-item.completed');
        completedElements.forEach(el => el.classList.add('removing'));

        setTimeout(() => {
            todos = todos.filter(todo => !todo.completed);
            saveDataAndRefresh();
        }, 250);
    }
}

// 9. 인라인 에디팅 시스템
function enableEditMode(todo, liElement) {
    editingTodoId = todo.id;
    const todoLeftZone = liElement.querySelector('.todo-left');
    
    todoLeftZone.innerHTML = `
        <select class="edit-select" aria-label="수정 카테고리 선택">
            <option value="personal" ${todo.category === 'personal' ? 'selected' : ''}>개인</option>
            <option value="work" ${todo.category === 'work' ? 'selected' : ''}>업무</option>
            <option value="study" ${todo.category === 'study' ? 'selected' : ''}>공부</option>
        </select>
        <input type="text" class="edit-input" value="${escapeHTML(todo.text)}" aria-label="수정 할 일 텍스트 입력">
        <span class="edit-tip" aria-hidden="true">[Enter:저장 / ESC:취소]</span>
    `;

    const editInput = todoLeftZone.querySelector('.edit-input');
    const editSelect = todoLeftZone.querySelector('.edit-select');
    
    editInput.focus();
    const tempVal = editInput.value;
    editInput.value = '';
    editInput.value = tempVal;

    // 인라인 키바인딩 가동
    editInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            saveInlineEdit(todo.id, editInput.value.trim(), editSelect.value);
        } else if (e.key === 'Escape') {
            editingTodoId = null;
            renderTodos();
        }
    });
}

function saveInlineEdit(id, newText, newCategory) {
    if (newText === '') {
        alert('내용을 입력해 주세요!');
        return;
    }
    todos = todos.map(todo => {
        if (todo.id === id) return { ...todo, text: newText, category: newCategory };
        return todo;
    });
    editingTodoId = null;
    saveDataAndRefresh();
}

function toggleTodo(id) {
    todos = todos.map(todo => {
        if (todo.id === id) return { ...todo, completed: !todo.completed };
        return todo;
    });
    saveDataAndRefresh();
}

// 10. 데이터 스토리지 저장 및 전역 새로고침 디스패처
function saveDataAndRefresh() {
    localStorage.setItem('todos', JSON.stringify(todos));
    localStorage.setItem('currentFilter', currentFilter);
    localStorage.setItem('currentSort', currentSort);
    renderTodos();
    updateDashboard();
}

// 11. [요구사항] 데이터 백업 내보내기 (JSON 파일 로컬 다운로드 스크립트)
exportBtn.addEventListener('click', () => {
    try {
        if (todos.length === 0) {
            alert("내보낼 데이터 백업본이 존재하지 않습니다.");
            return;
        }
        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(todos, null, 2));
        const downloadAnchor = document.createElement('a');
        downloadAnchor.setAttribute("href", dataStr);
        downloadAnchor.setAttribute("download", `localdo_backup_${new Date().toISOString().slice(0,10)}.json`);
        document.body.appendChild(downloadAnchor);
        downloadAnchor.click();
        downloadAnchor.remove();
    } catch (err) {
        alert("백업 파일 처리 추출 중 에러가 발생했습니다: " + err.message);
    }
});

// 12. [요구사항] 데이터 유입 가져오기 가동 (샌드박스 안정성 파싱 탑재)
importFile.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(event) {
        try {
            const importedData = JSON.parse(event.target.result);
            
            // 데이터 무결성 검증 필터 스크리닝
            if (!Array.isArray(importedData) || (importedData.length > 0 && !importedData[0].hasOwnProperty('text'))) {
                throw new Error("유효하지 않은 LocalDo 파일 포맷 규격 구조입니다.");
            }

            // 가져오기 전 병합/대체 동의 체크 다이얼로그 호출
            if (confirm(`기존 로컬 보관 데이터에 추가하여 병합하시겠습니까?\n[확인]을 누르면 데이터를 병합하고, [취소]를 누르면 완전히 덮어씌웁니다.`)) {
                // 병합 로직 진행 (중복 ID 타임스탬프 재보정 예외 완비)
                importedData.forEach(item => {
                    item.id = item.id + Math.floor(Math.random() * 1000); // 충돌 우회 방지 유니크 난수화
                    todos.push(item);
                });
            } else {
                if(!confirm("기존 데이터가 완전히 유실됩니다. 그래도 덮어쓰시겠습니까?")) {
                    importFile.value = '';
                    return;
                }
                todos = importedData;
            }

            saveDataAndRefresh();
            alert("성공적으로 복구 데이터를 인클루드 완료했습니다!");
        } catch (err) {
            alert("파일을 파싱 분석하는 데 에러가 확인되었습니다: " + err.message);
        } finally {
            importFile.value = ''; // 초기화하여 동일 파일 연속 업로드 지원
        }
    };
    reader.readAsText(file);
});

// 13. [요구사항] 고급 다중 필터 & 복합 정렬 분기 알고리즘
function getFilteredAndSortedTodos() {
    // 카테고리 필터
    let result = todos.filter(todo => {
        if (currentFilter === 'all') return true;
        return todo.category === currentFilter;
    });

    // 실시간 텍스트 서치 필터
    if (searchQuery !== '') {
        result = result.filter(todo => 
            todo.text.toLowerCase().includes(searchQuery.toLowerCase())
        );
    }

    // [정렬 분기 조건 계산 처리]
    if (currentSort === 'dateDesc') {
        result.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    } else if (currentSort === 'dateAsc') {
        result.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    } else if (currentSort === 'category') {
        result.sort((a, b) => a.category.localeCompare(b.category));
    } else if (currentSort === 'status') {
        result.sort((a, b) => a.completed - b.completed);
    }
    // 'custom' 정렬은 todos 배열 고유의 순서를 그대로 추종 및 추적 렌더링을 진행합니다.
    return result;
}

// 14. [요구사항] HTML5 네이티브 드래그 앤 드롭 API 구현 (Sortable 최적화 완료)
let dragSrcEl = null;

function handleDragStart(e) {
    if (currentSort !== 'custom') return; // 수동 정렬 모드가 아니면 드래그 잠금 금지
    this.classList.add('dragging');
    dragSrcEl = this;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', this.getAttribute('data-id'));
}

function handleDragOver(e) {
    if (currentSort !== 'custom') return;
    if (e.preventDefault) e.preventDefault(); // 드롭 타겟 승인 처리 허용
    this.classList.add('drag-over');
    return false;
}

function handleDragLeave() {
    this.classList.remove('drag-over');
}

function handleDrop(e) {
    if (currentSort !== 'custom') return;
    e.stopPropagation();

    const dragId = parseInt(e.dataTransfer.getData('text/plain'));
    const dropId = parseInt(this.getAttribute('data-id'));

    if (dragSrcEl !== this) {
        const dragIndex = todos.findIndex(t => t.id === dragId);
        const dropIndex = todos.findIndex(t => t.id === dropId);

        if (dragIndex !== -1 && dropIndex !== -1) {
            // 원본 데이터 위치 재조합 스와이프 슬라이싱 가동
            const [targetItem] = todos.splice(dragIndex, 1);
            todos.splice(dropIndex, 0, targetItem);
            saveDataAndRefresh();
        }
    }
    return false;
}

function handleDragEnd() {
    const items = todoList.querySelectorAll('.todo-item');
    items.forEach(item => {
        item.classList.remove('dragging');
        item.classList.remove('drag-over');
    });
}

// 15. 고성능 돔(DOM) 최소 조작 리스트 렌더러
function renderTodos() {
    // 렌더링 초기화 시 메모리 부하 방지 기법
    todoList.innerHTML = '';

    const targetList = getFilteredAndSortedTodos();

    if (targetList.length === 0) {
        const emptyLi = document.createElement('li');
        emptyLi.className = "empty-message";
        emptyLi.setAttribute('role', 'status');
        emptyLi.textContent = searchQuery !== '' ? "검색 결과와 매칭되는 할 일이 없습니다." : "할 일이 없습니다. 추가해보세요!";
        todoList.appendChild(emptyLi);
        return;
    }

    // DocumentFragment를 사용하여 대량의 리스트도 단 한 번의 DOM 트리 페인팅으로 고속 처리 수행
    const fragment = document.createDocumentFragment();

    targetList.forEach(todo => {
        const li = document.createElement('li');
        li.className = `todo-item ${todo.completed ? 'completed' : ''}`;
        li.setAttribute('data-id', todo.id);
        
        // 수동 정렬 모드인 경우에만 스크린 접근성 마크업 및 드래그 권한 부여
        if (currentSort === 'custom') {
            li.classList.add('draggable-mode');
            li.setAttribute('draggable', 'true');
            li.setAttribute('title', '드래그하여 순서를 바꿀 수 있습니다. (더블클릭 시 편집)');
        }

        if (editingTodoId !== todo.id) {
            const categoryHan = categoryNames[todo.category] || '개인';
            
            // 시각 장애인을 위한 웹 접근성 요건 충족용 정보 주입 전개 기술
            li.innerHTML = `
                <div class="todo-left" role="presentation">
                    <input type="checkbox" class="todo-checkbox" ${todo.completed ? 'checked' : ''} aria-label="${categoryHan} 분야의 할 일, ${escapeHTML(todo.text)} 완료 상태 변경 체크박스">
                    <span class="category-tag tag-${todo.category}">${categoryHan}</span>
                    <span class="todo-text">${escapeHTML(todo.text)}</span>
                </div>
                <div class="todo-right" role="presentation">
                    <span class="time-stamp" aria-label="생성 시점">${timeAgo(todo.createdAt)}</span>
                    <button class="delete-btn" aria-label="${escapeHTML(todo.text)} 항목 삭제 버튼">&times;</button>
                </div>
            `;

            // 기능적 내부 이벤트 핸들러 바인딩 코드 전개
            li.querySelector('.todo-checkbox').addEventListener('change', () => toggleTodo(todo.id));
            li.querySelector('.delete-btn').addEventListener('click', () => deleteTodo(todo.id, li));
            li.querySelector('.todo-left').addEventListener('dblclick', () => {
                if (todo.completed) return;
                enableEditMode(todo, li);
            });

            // 수동 정렬 상태 전용 드래그 이벤트 통합 연결 바인딩
            if (currentSort === 'custom') {
                li.addEventListener('dragstart', handleDragStart, false);
                li.addEventListener('dragover', handleDragOver, false);
                li.addEventListener('dragleave', handleDragLeave, false);
                li.addEventListener('drop', handleDrop, false);
                li.addEventListener('dragend', handleDragEnd, false);
            }
        } else {
            editingTodoId = todo.id;
        }

        fragment.appendChild(li);
        if (editingTodoId === todo.id) enableEditMode(todo, li);
    });

    todoList.appendChild(fragment);
}

// 상대 시간 환산 포맷터 모듈
function timeAgo(isoString) {
    const diffInMs = new Date() - new Date(isoString);
    const diffInMins = Math.floor(diffInMs / 60000);

    if (diffInMins < 1) return '방금 전';
    if (diffInMins < 60) return `${diffInMins}분 전`;
    const diffInHours = Math.floor(diffInMins / 60);
    if (diffInHours < 24) return `${diffInHours}시간 전`;
    return `${Math.floor(diffInHours / 24)}일 전`;
}

function escapeHTML(text) {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}

function toggleTheme() {
    currentTheme = currentTheme === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', currentTheme);
    localStorage.setItem('theme', currentTheme);
    updateThemeButtonUI();
}

function updateThemeButtonUI() {
    themeToggleBtn.textContent = currentTheme === 'light' ? '🌙 다크 모드' : '☀️ 라이트 모드';
}

function setActiveFilterButton(filter) {
    filterButtons.forEach(btn => {
        if (btn.getAttribute('data-filter') === filter) {
            btn.classList.add('active');
            btn.setAttribute('aria-selected', 'true');
        } else {
            btn.classList.remove('active');
            btn.setAttribute('aria-selected', 'false');
        }
    });
}

// ====== 최적화 이벤트 바인더 목록 ======

addBtn.addEventListener('click', addTodo);
todoInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') addTodo(); });

filterButtons.forEach(button => {
    button.addEventListener('click', (e) => {
        currentFilter = e.target.getAttribute('data-filter');
        setActiveFilterButton(currentFilter);
        saveDataAndRefresh();
    });
});

// 정렬 셀렉트 박스 체인지 이벤트 연동
sortSelect.addEventListener('change', (e) => {
    currentSort = e.target.value;
    saveDataAndRefresh();
});

// 검색 성능 최적화: 검색 입력창에 200ms 단위 디바운스 필터 가동 연동
searchInput.addEventListener('input', debounce((e) => {
    searchQuery = e.target.value;
    renderTodos();
}, 200));

clearCompletedBtn.addEventListener('click', clearCompletedTodos);
themeToggleBtn.addEventListener('click', toggleTheme);

// 글로벌 단축키 바인더
window.addEventListener('keydown', (e) => {
    if (e.altKey) {
        const key = e.key.toLowerCase();
        if (key === 'n') { e.preventDefault(); todoInput.focus(); }
        else if (key === 'd') { e.preventDefault(); toggleTheme(); }
        else if (['1', '2', '3', '4'].includes(key)) {
            e.preventDefault();
            const filters = ['all', 'work', 'personal', 'study'];
            currentFilter = filters[parseInt(key) - 1];
            setActiveFilterButton(currentFilter);
            saveDataAndRefresh();
        }
    }
});

// 앱 엔진 실행 가동
init();
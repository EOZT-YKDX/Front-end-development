// 获取登录表单元素
const loginForm = document.getElementById("card_form");

// 检测是否为非移动设备（支持鼠标悬浮，且排除移动设备特征）
const isDesktop = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

if (isDesktop) {
    let isFirstMove = true; // 标记是否为进入后的第一次移动

    // 鼠标进入时启用3D效果
    loginForm.addEventListener('mouseenter', () => {
        loginForm.style.transition = 'transform 0.3s ease-out, box-shadow 0.3s ease-out';
        isFirstMove = true;
    });

    // 鼠标移动事件监听
    loginForm.addEventListener('mousemove', (e) => {
        // 第一次移动使用0.3秒过渡，之后使用快速响应
        if (isFirstMove) {
            isFirstMove = false;
        } else {
            loginForm.style.transition = 'transform 0.1s ease-out, box-shadow 0.3s ease';
        }
        
        // 获取卡片的位置信息
        const rect = loginForm.getBoundingClientRect();
        
        // 计算鼠标在卡片内的相对位置
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;
        
        // 计算鼠标在卡片中的百分比位置 (0-1)
        const percentX = mouseX / rect.width;
        const percentY = mouseY / rect.height;
        
        // 计算旋转角度 (最大15度)
        // 鼠标在上方时，percentY小，rotateX为正（上方抬起）
        // 鼠标在左方时，percentX小，rotateY为负（左方抬起）
        const rotateX = (0.5 - percentY) * 15; // Y轴方向控制X轴旋转
        const rotateY = (percentX - 0.5) * 15; // X轴方向控制Y轴旋转
        
        // 计算skew值，增强3D效果
        const skewX = (percentX - 0.5) * -3;
        const skewY = (percentY - 0.5) * 3;
        
        // 应用3D变换
        loginForm.style.transform = `
            perspective(1000px) 
            rotateX(${rotateX}deg) 
            rotateY(${rotateY}deg) 
            skewX(${skewX}deg) 
            skewY(${skewY}deg)
            translateY(-2px)
        `;
        
        // 动态阴影效果
        loginForm.style.boxShadow = `
            ${-rotateY * 2}px ${rotateX * 2}px 50px rgba(0, 0, 0, 0.8),
            0 0 30px rgba(123, 104, 174, 0.3)
        `;
    });

    // 鼠标离开时恢复原状
    loginForm.addEventListener('mouseleave', () => {
        loginForm.style.transition = 'transform 0.3s ease-out, box-shadow 0.3s ease-out';
        loginForm.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) skewX(0deg) skewY(0deg) translateY(0px)';
        loginForm.style.boxShadow = '0 8px 32px rgba(0, 0, 0, 0.6)';
    });
}
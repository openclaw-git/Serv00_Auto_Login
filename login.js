const fs = require('fs');
const puppeteer = require('puppeteer');

function formatToISO(date) {
  return date.toISOString().replace('T', ' ').replace('Z', '').replace(/\.\d{3}Z/, '');
}

async function delayTime(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

(async () => {
  // 读取 accounts.json 中的 JSON 字符串
  const accountsJson = fs.readFileSync('accounts.json', 'utf-8');
  const accounts = JSON.parse(accountsJson);

  const runStart = new Date();
  const results = [];

  for (const account of accounts) {
    const { username, password, panelnum } = account;

    // 单个账号的结果记录（绝不写入密码）
    const result = {
      username: username,
      panelnum: panelnum,
      status: 'error',
      time_beijing: null,
      time_utc: null,
      error: null
    };

    const browser = await puppeteer.launch({ headless: false });
    const page = await browser.newPage();

    let url = `https://panel${panelnum}.serv00.com/login/?next=/`;

    try {
      // 修改网址为新的登录页面（serv00 页面有长连接，networkidle2 会永远等不到，
      // 用 domcontentloaded + 下面的 waitForSelector 判就绪即可）
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });

      // 等待用户名输入框出现
      await page.waitForSelector('#id_username', { timeout: 15000 });

      // 清空用户名输入框的原有值
      const usernameInput = await page.$('#id_username');
      if (usernameInput) {
        await usernameInput.click({ clickCount: 3 }); // 选中输入框的内容
        await usernameInput.press('Backspace'); // 删除原来的值
      }

      // 输入实际的账号和密码
      await page.type('#id_username', username);
      await page.type('#id_password', password);

      // 提交登录表单：限定在真正的登录表单（data-login-form）内找按钮，
      // 避开页面上语言切换/弹窗表单里的同名 submit 按钮（不可点击）
      try {
        const loginButton = await page.waitForSelector(
          'form[data-login-form] button[type="submit"], form[data-login-form] input[type="submit"]',
          { timeout: 15000 }
        );
        await loginButton.click();
      } catch (e) {
        // 兜底：直接在页面内提交登录表单
        const submitted = await page.evaluate(() => {
          const form = document.querySelector('form[data-login-form]') ||
            (document.querySelector('#id_password') &&
             document.querySelector('#id_password').closest('form'));
          if (!form) return false;
          form.submit();
          return true;
        });
        if (!submitted) throw new Error('无法找到登录表单');
      }

      // 等待登录跳转（若页面无跳转事件则超时放行，交给下面的登录态判断）
      await page.waitForNavigation({ timeout: 30000 }).catch(() => {});

      // 判断是否登录成功（兼容新版 DevilWEB 面板：无 /logout/ 链接，
      // 登录后跳到 /next/，标题 Dashboard，正文含用户名）
      const checkLoggedIn = () => page.evaluate((user) => {
        const oldLogout = document.querySelector('a[href="/logout/"]');
        const notOnLoginPage = !location.pathname.startsWith('/login');
        const isDashboard = /Dashboard/i.test(document.title) ||
          /Dashboard/i.test(document.body.innerText);
        const userVisible = document.body.innerText.includes(user);
        return oldLogout !== null || (notOnLoginPage && isDashboard && userVisible);
      }, username);

      let isLoggedIn = await checkLoggedIn();
      if (!isLoggedIn) {
        // 页面可能有二次渲染，最多再等 15 秒
        await new Promise(resolve => setTimeout(resolve, 3000));
        isLoggedIn = await checkLoggedIn();
      }

      // 获取当前的UTC时间和北京时间
      const nowUtc = formatToISO(new Date());// UTC时间
      const nowBeijing = formatToISO(new Date(new Date().getTime() + 8 * 60 * 60 * 1000)); // 北京时间东8区，用算术来搞

      if (isLoggedIn) {
        result.status = 'success';
        result.time_beijing = nowBeijing;
        result.time_utc = nowUtc;
        console.log(`账号 ${username} 于北京时间 ${nowBeijing}（UTC时间 ${nowUtc}）登录成功！`);
      } else {
        result.status = 'failed';
        result.time_beijing = nowBeijing;
        result.time_utc = nowUtc;
        result.error = '登录失败，请检查账号和密码是否正确';
        console.error(`账号 ${username} 登录失败，请检查账号和密码是否正确。`);
      }
    } catch (error) {
      result.status = 'error';
      result.error = String((error && error.message) || error);
      console.error(`账号 ${username} 登录时出现错误: ${error}`);
    } finally {
      results.push(result);

      // 关闭页面和浏览器
      await page.close();
      await browser.close();

      // 用户之间添加随机延时
      const delay = Math.floor(Math.random() * 8000) + 1000; // 随机延时1秒到8秒之间
      await delayTime(delay);
    }
  }

  // 汇总结果并写入 JSON 文件（供 workflow 推送到 data/ 目录）
  const summary = {
    run_beijing: formatToISO(new Date(runStart.getTime() + 8 * 60 * 60 * 1000)),
    run_utc: formatToISO(runStart),
    total: results.length,
    success: results.filter(r => r.status === 'success').length,
    failed: results.filter(r => r.status === 'failed').length,
    error: results.filter(r => r.status === 'error').length,
    accounts: results
  };
  fs.writeFileSync('login_result.json', JSON.stringify(summary, null, 2));

  console.log('所有账号登录完成！结果已写入 login_result.json');
})();

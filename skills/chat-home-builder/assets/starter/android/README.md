# Android 客户端与内置接入

日常使用直接下载发行版 APK。需要 Android 10 或更高版本，并建议更新系统 WebView。安装后点右上菜单的「设置」。详细协议见[接入说明](../frontend/README.md)。应用不依赖电脑，不附模型或个人密钥。

## 修改并自行打包

1. 准备 Python 3.9+、JDK 17、Android SDK Platform 35 和 Build Tools 35.0.0。设置 `JAVA_HOME`、`ANDROID_HOME`。构建工具从 SDK 标准目录读取，也可以分别用 `ANDROID_JAR`、`BUILD_TOOLS` 指向 android.jar 文件和工具目录。
2. 使用自己的签名文件。首次可在仓库外执行下方命令，用交互提示设置密码。只有一个别名，私钥与存储密码保持一致。将文件绝对路径放入 `CHAT_KEYSTORE`，密码通过私有环境变量 `CHAT_SIGN_PASS` 提供。妥善保存签名文件，升级必须使用原签名。
3. 在项目根目录构建到新的输出文件。脚本仅打包七个前端静态文件和项目许可，编译 Java、对齐并验签。发布不同应用请更换包名、图标和版本号。

```sh
keytool -genkeypair -alias home -keyalg RSA -keysize 3072 -validity 10000 -storetype PKCS12 -keystore ../home.p12
python android/build.py ../Chat-Home.apk
```

## 运行路径与验收

- [Main.java](src/Main.java) 在固定本地资源域加载界面。图片和文件可用系统文档选择器多选，图片写入 Pictures/Chat Home，普通文件保存至 Download/Chat Home。普通文件传输与插话需要同步 Webhook 支持。按住说话才申请麦克风。左滑取消，右滑转文字，松手先暂存。转写接口在设置里独立配置，默认关闭。无需相册全盘读取权限。
- [Home.java](src/Home.java) 保存本机配置和花园，执行 HTTPS 或回环请求。界面只读密钥是否存在。手机 Webhook 需要同步 JSON 回复，不监听外部端口。
- [Companion.java](src/Companion.java) 处理[聊天辅助](../frontend/README.md#聊天辅助)。默认译写提示词和桌面端共用 `frontend/prompts.json`。启用自主跟踪后，[FollowJob.java](src/FollowJob.java) 申请独立的周期任务，系统根据网络与省电情况调度。开启、取消、应用重启、回到前台收取消息和自然后台调度要分别检查。
- [GardenJob.java](src/GardenJob.java) 使用 JobScheduler 定期检查。系统批处理任务，检查周期为 15 分钟，实际执行时间由系统决定。关掉开关会取消后续任务。强行停止后请重新启动应用。
- 先用本地示例检查发送、分段、刷新和历史搜索。再用测试服务检查两段一次主请求、相册选图与多选存图，切换服务确认不会转发旧历史。关闭网络检查失败提示，重开后不能重复发送。花园要分别检查手记、手动探索、系统调度、重复触发和关闭。

手机的 WebView 存储、应用私有配置和桌面数据彼此独立。卸载前确认是否还需要当前记录。自签名包无法直接覆盖其他签名的同包名应用。

include $(TOPDIR)/rules.mk

PKG_NAME:=luci-app-cputemp
PKG_VERSION:=1.0
PKG_RELEASE:=2

PKG_BUILD_DIR:=$(BUILD_DIR)/$(PKG_NAME)
PKG_MAINTAINER:=xuxin1955

include $(INCLUDE_DIR)/package.mk

define Package/luci-app-cputemp
  SECTION:=luci
  CATEGORY:=LuCI
  SUBMENU:=3. Applications
  TITLE:=CPU thermal control for msm8916
  DEPENDS:=+uci
  PKGARCH:=all
endef

define Package/luci-app-cputemp/description
  Dynamic CPU thermal control for Qualcomm msm8916.
  Reads CPU temperature and lowers cpufreq max frequency by configurable thresholds.
endef

define Build/Prepare
	mkdir -p $(PKG_BUILD_DIR)
endef

define Build/Compile
endef

define Package/luci-app-cputemp/install
	$(INSTALL_DIR) $(1)/etc/config
	$(INSTALL_DATA) ./files/etc/config/cputemp $(1)/etc/config/cputemp
	$(INSTALL_DIR) $(1)/etc/init.d
	$(INSTALL_BIN) ./files/etc/init.d/cputemp $(1)/etc/init.d/cputemp
	$(INSTALL_DIR) $(1)/usr/sbin
	$(INSTALL_BIN) ./files/usr/sbin/cputempd $(1)/usr/sbin/cputempd
	$(INSTALL_DIR) $(1)/usr/share/rpcd/acl.d
	$(INSTALL_DATA) ./files/usr/share/rpcd/acl.d/luci-app-cputemp.json $(1)/usr/share/rpcd/acl.d/luci-app-cputemp.json
	$(INSTALL_DIR) $(1)/www/luci-static/resources/view/status/include
	$(INSTALL_DATA) ./htdocs/luci-static/resources/view/status/include/15_cputemp_v2.js $(1)/www/luci-static/resources/view/status/include/15_cputemp_v2.js
endef

define Package/luci-app-cputemp/postinst
#!/bin/sh
[ -n "$${IPKG_INSTROOT}" ] || {
	rm -f /www/luci-static/resources/view/status/include/15_cputemp.js
	rm -f /tmp/luci-indexcache.*
	rm -rf /tmp/luci-modulecache/
	exit 0
}
endef

$(eval $(call BuildPackage,luci-app-cputemp))
